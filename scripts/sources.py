"""Pinned sources of the question data: download, verify and read them."""

lazy import hashlib
lazy import string
lazy import urllib.request
lazy from pathlib import Path
lazy from typing import Final

lazy from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

lazy from photos import REPLACEMENTS, cache_name

ROOT: Final = Path(__file__).resolve().parent.parent
CACHE: Final = ROOT / ".cache" / "sources"

EDITION: Final = "07.05.2025"
PDF_URL: Final = (
    "https://www.bamf.de/SharedDocs/Anlagen/DE/Integration/Einbuergerung/"
    "gesamtfragenkatalog-lebenindeutschland.pdf?__blob=publicationFile&v=23"
)
PDF_SHA256: Final = "edd3ed5e56a35241b6cc61aa0630482dc9e64498db508a7d6892ccee2ec707a9"
LEZEROQ: Final = (
    "https://raw.githubusercontent.com/lezeroq/lebenindeutschland/"
    "7852ad664f4f5a05bf447a4b50a2579f8efc55d6"
)
ABDULLAH: Final = (
    "https://raw.githubusercontent.com/abdullahbutt/leben-in-deutschland-test/"
    "877812a65d5edae9a8b24e21bce531c32ce65613"
)
SOURCES: Final = frozendict({
    "katalog.pdf": PDF_URL,
    "lezeroq-questions.json": f"{LEZEROQ}/data/questions.json",
    "lezeroq-en.json": f"{LEZEROQ}/translations/en.json",
    "abdullahbutt-quiz-data.json": f"{ABDULLAH}/quiz-data.json",
})
DOWNLOAD_TIMEOUT: Final = 60

# Order matches the catalogue: code, German name, slug of the explanation source.
STATES: Final = (
    ("BW", "Baden-Württemberg", "baden-wuerttemberg"),
    ("BY", "Bayern", "bayern"),
    ("BE", "Berlin", "berlin"),
    ("BB", "Brandenburg", "brandenburg"),
    ("HB", "Bremen", "bremen"),
    ("HH", "Hamburg", "hamburg"),
    ("HE", "Hessen", "hessen"),
    ("MV", "Mecklenburg-Vorpommern", "mecklenburg-vorpommern"),
    ("NI", "Niedersachsen", "niedersachsen"),
    ("NW", "Nordrhein-Westfalen", "nordrhein-westfalen"),
    ("RP", "Rheinland-Pfalz", "rheinland-pfalz"),
    ("SL", "Saarland", "saarland"),
    ("SN", "Sachsen", "sachsen"),
    ("ST", "Sachsen-Anhalt", "sachsen-anhalt"),
    ("SH", "Schleswig-Holstein", "schleswig-holstein"),
    ("TH", "Thüringen", "thueringen"),
)


class SourceError(Exception):
    """A source is missing, changed or malformed."""


class _Source(BaseModel):
    """The fields the build reads of a JSON source, with strict types; others are ignored."""

    model_config = ConfigDict(strict=True, frozen=True)


class Translation(_Source):
    """English wording of a question."""

    question: str = Field(alias="q")
    options: tuple[str, ...] = Field(alias="o")


class KeyEntry(_Source):
    """A question in the answer key."""

    qid: str = Field(alias="id")
    question: str = Field(alias="q")
    options: tuple[str, ...] = Field(alias="o")
    answer: int = Field(alias="a")
    image: str | None = Field(default=None, alias="img")

    @property
    def section(self) -> str:
        """The id without its number: `g` for general questions, else the state's code."""
        return self.qid.rstrip(string.digits)


class _KeyState(_Source):
    questions: list[KeyEntry]


class _KeyOrigin(_Source):
    pdf_sha256: str


class _KeyFile(_Source):
    source: _KeyOrigin
    general: list[KeyEntry]
    states: dict[str, _KeyState]


class _Option(_Source):
    de: str


class ExplanationEntry(_Source):
    """Explanations and the correct option as the explanation source knows them."""

    english: str = Field(alias="exp_en")
    german: str = Field(alias="exp_de")
    options: list[_Option]
    correct: int

    @property
    def correct_option(self) -> str:
        """German wording of the correct option."""
        return self.options[self.correct].de


class _GeneralExplanation(ExplanationEntry):
    id: int


class _ExplanationState(_Source):
    questions: list[ExplanationEntry]


class _ExplanationFile(_Source):
    general: list[_GeneralExplanation]
    states: dict[str, _ExplanationState]


def _download(url: str, path: Path) -> None:
    if not url.startswith("https://"):
        msg = f"refusing to download from a non-HTTPS URL: {url}"
        raise SourceError(msg)
    # Wikimedia asks automated clients for a descriptive User-Agent with a contact URL.
    agent = "einbuergerungstest-trainer (https://github.com/IndrajeetPatil/einbuergerungstest)"
    request = urllib.request.Request(url, headers={"User-Agent": agent})
    with urllib.request.urlopen(request, timeout=DOWNLOAD_TIMEOUT) as response:
        path.write_bytes(response.read())


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_pdf(pdf: Path, expected: str = PDF_SHA256) -> None:
    """Stop when the catalogue PDF is not the pinned edition."""
    if _sha256(pdf) != expected:
        msg = (
            "The BAMF PDF changed (SHA-256 mismatch): a new catalogue edition was probably "
            "published. Review it, then update EDITION, PDF_SHA256 and the pinned sources."
        )
        raise SourceError(msg)


def verify_photo(qid: str, path: Path, expected: str) -> None:
    """Stop when a replacement photo is not the pinned file."""
    if _sha256(path) != expected:
        msg = (
            f"{qid}: the replacement photo changed (SHA-256 mismatch). Check it still shows "
            "the scene and carries the same licence, then update its hash in photos.py."
        )
        raise SourceError(msg)


def fetch(*, refresh: bool) -> None:
    """Download missing (or, with refresh, all) sources and verify the pinned files."""
    CACHE.mkdir(parents=True, exist_ok=True)
    downloads = {**SOURCES, **{cache_name(qid): p.url for qid, p in REPLACEMENTS.items()}}
    for name, url in downloads.items():
        path = CACHE / name
        if refresh or not path.exists():
            print(f"downloading {name}")
            _download(url, path)
    verify_pdf(CACHE / "katalog.pdf")
    for qid, photo in REPLACEMENTS.items():
        verify_photo(qid, CACHE / cache_name(qid), photo.sha256)


def read_source(name: str) -> bytes:
    """Content of a cached source."""
    return (CACHE / name).read_bytes()


def answer_key(content: bytes) -> list[KeyEntry]:
    """General then state questions of the answer key, in catalogue order."""
    data = _KeyFile.model_validate_json(content)
    if data.source.pdf_sha256 != PDF_SHA256:
        msg = "the answer key was built from a different catalogue edition"
        raise SourceError(msg)
    local = [entry for code, _, _ in STATES for entry in data.states[code].questions]
    return data.general + local


def translations(content: bytes) -> dict[str, Translation]:
    """English wording keyed by question id."""
    return TypeAdapter(dict[str, Translation]).validate_json(content)


def explanations(content: bytes) -> dict[str, ExplanationEntry]:
    """Explanations keyed by question id."""
    data = _ExplanationFile.model_validate_json(content)
    result: dict[str, ExplanationEntry] = {f"g{note.id}": note for note in data.general}
    for code, _, slug in STATES:
        notes = data.states[slug].questions
        result |= {f"{code}{number}": note for number, note in enumerate(notes, 1)}
    return result
