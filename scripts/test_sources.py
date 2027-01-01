"""Tests for reading and verifying the pinned sources."""

lazy import hashlib
lazy import json
lazy from pathlib import Path

lazy import pytest
lazy from pydantic import ValidationError

lazy from sources import (
    PDF_SHA256,
    STATES,
    SourceError,
    Translation,
    answer_key,
    explanations,
    translations,
    verify_pdf,
)


def encode(value: object) -> bytes:
    return json.dumps(value).encode()


def test_verify_pdf_accepts_the_pinned_edition_only(tmp_path: Path) -> None:
    pdf = tmp_path / "katalog.pdf"
    pdf.write_bytes(b"catalogue")
    verify_pdf(pdf, hashlib.sha256(b"catalogue").hexdigest())
    with pytest.raises(SourceError, match="new catalogue edition"):
        verify_pdf(pdf)


def test_answer_key_rejects_another_edition() -> None:
    with pytest.raises(SourceError, match="different catalogue edition"):
        answer_key(encode({"source": {"pdf_sha256": "other"}, "general": [], "states": {}}))


def test_answer_key_reads_general_then_state_questions() -> None:
    entry = {"id": "g1", "q": "Frage?", "o": ["a", "b", "c", "d"], "a": 3, "img": None}
    states: dict[str, object] = {code: {"questions": []} for code, _, _ in STATES}
    states["TH"] = {"questions": [entry | {"id": "TH10"}]}
    data = {"source": {"pdf_sha256": PDF_SHA256}, "general": [entry], "states": states}
    key = answer_key(encode(data))
    assert [(item.qid, item.section, item.answer) for item in key] == [
        ("g1", "g", 3),
        ("TH10", "TH", 3),
    ]


def test_translations_are_keyed_by_id() -> None:
    assert translations(encode({"g1": {"q": "Question?", "o": ["a", "b"]}})) == {
        "g1": Translation(q="Question?", o=("a", "b")),
    }


def test_explanations_record_the_correct_option() -> None:
    general = {
        "id": 7,
        "exp_en": "Because.",
        "exp_de": "Weil.",
        "options": [{"de": "nein"}, {"de": "ja"}],
        "correct": 1,
    }
    states = {slug: {"questions": []} for _, _, slug in STATES}
    data = {"general": [general], "states": states}
    assert explanations(encode(data))["g7"].correct_option == "ja"


@pytest.mark.parametrize("answer", [True, "1", 1.0, None])
def test_answer_key_rejects_a_malformed_answer(answer: object) -> None:
    entry = {"id": "g1", "q": "Frage?", "o": ["a", "b", "c", "d"], "a": answer}
    data = {"source": {"pdf_sha256": PDF_SHA256}, "general": [entry], "states": {}}
    with pytest.raises(ValidationError, match=r"general\.0\.a"):
        answer_key(encode(data))


def test_translations_reject_a_missing_field() -> None:
    with pytest.raises(ValidationError, match="Field required"):
        translations(encode({"g1": {"q": "Question?"}}))
