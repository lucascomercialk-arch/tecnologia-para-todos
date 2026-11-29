"""Esquemas Pydantic e regras estritas de validação para a API de Tasks."""

from __future__ import annotations

import json
import re
from enum import Enum
from typing import Any, Literal, Optional

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    ValidationError,
    field_validator,
    model_validator,
)

ALLOWED_MODULES = (
    "python",
    "html",
    "melhorias",
    "geral",
    "bug",
    "glossario",
    "playground",
)
ALLOWED_PRIORITIES = ("baixa", "normal", "alta")
ALLOWED_STATUSES = ("pending", "in_progress", "done")

_CLIENT_ID_RE = re.compile(r"^[A-Za-z0-9._-]{6,128}$")
_TASK_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
_CONTROL_CHARS_TITLE_RE = re.compile(r"[\x00-\x1f\x7f]")
_CONTROL_CHARS_DESC_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def validate_client_id(raw_value: Optional[str]) -> str:
    """Valida o identificador anônimo enviado no header X-Client-Id."""
    cleaned = (raw_value or "").strip()
    if not cleaned:
        raise ValueError("Header X-Client-Id é obrigatório e não pode ser vazio.")
    if len(cleaned) > 128:
        raise ValueError("Header X-Client-Id excede o tamanho máximo permitido.")
    if not _CLIENT_ID_RE.match(cleaned):
        raise ValueError(
            "Header X-Client-Id inválido: use 6 a 128 caracteres (letras, números, '.', '_' ou '-')."
        )
    return cleaned


def validate_task_id(raw_value: str) -> str:
    """Valida o formato do identificador da task no path."""
    cleaned = (raw_value or "").strip()
    if not _TASK_ID_RE.match(cleaned):
        raise ValueError("Identificador de task inválido.")
    return cleaned


def _validate_title_value(value: str) -> str:
    if _CONTROL_CHARS_TITLE_RE.search(value):
        raise ValueError("O título contém caracteres de controle ou quebras de linha inválidas.")
    cleaned = value.strip()
    if len(cleaned) < 5 or len(cleaned) > 120:
        raise ValueError("O título deve ter entre 5 e 120 caracteres.")
    return cleaned


def _validate_module_value(value: str) -> str:
    cleaned = value.strip().lower()
    if cleaned not in ALLOWED_MODULES:
        allowed = ", ".join(ALLOWED_MODULES)
        raise ValueError(f"Módulo inválido. Valores permitidos: {allowed}.")
    return cleaned


def _validate_description_value(value: Optional[str]) -> str:
    if value is None:
        return ""
    normalized = value.replace("\r\n", "\n").replace("\r", "\n")
    if _CONTROL_CHARS_DESC_RE.search(normalized):
        raise ValueError("A descrição contém caracteres de controle inválidos.")
    cleaned = normalized.strip()
    if not cleaned:
        return ""
    if len(cleaned) < 10 or len(cleaned) > 1000:
        raise ValueError("A descrição (quando informada) deve ter entre 10 e 1000 caracteres.")
    return cleaned


def _validate_priority_value(value: str) -> str:
    cleaned = value.strip().lower()
    if cleaned not in ALLOWED_PRIORITIES:
        allowed = ", ".join(ALLOWED_PRIORITIES)
        raise ValueError(f"Prioridade inválida. Valores permitidos: {allowed}.")
    return cleaned


class TaskCreate(BaseModel):
    """Payload de criação de task (POST /api/tasks)."""

    model_config = ConfigDict(extra="forbid")

    title: str
    module: str = "melhorias"
    description: Optional[str] = ""
    priority: str = "normal"

    @field_validator("title")
    @classmethod
    def check_title(cls, value: str) -> str:
        return _validate_title_value(value)

    @field_validator("module")
    @classmethod
    def check_module(cls, value: str) -> str:
        return _validate_module_value(value)

    @field_validator("description")
    @classmethod
    def check_description(cls, value: Optional[str]) -> str:
        return _validate_description_value(value)

    @field_validator("priority")
    @classmethod
    def check_priority(cls, value: str) -> str:
        return _validate_priority_value(value)


class TaskUpdate(BaseModel):
    """Payload de atualização parcial de task (PATCH /api/tasks/{id})."""

    model_config = ConfigDict(extra="forbid")

    title: Optional[str] = None
    module: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None

    @field_validator("title")
    @classmethod
    def check_title(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return _validate_title_value(value)

    @field_validator("module")
    @classmethod
    def check_module(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return _validate_module_value(value)

    @field_validator("description")
    @classmethod
    def check_description(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return _validate_description_value(value)

    @field_validator("priority")
    @classmethod
    def check_priority(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return _validate_priority_value(value)

    @field_validator("status")
    @classmethod
    def check_status(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip().lower()
        if cleaned not in ALLOWED_STATUSES:
            allowed = ", ".join(ALLOWED_STATUSES)
            raise ValueError(f"Status inválido. Valores permitidos: {allowed}.")
        return cleaned


class TaskPublic(BaseModel):
    """Representação pública de uma task (sem owner_id)."""

    id: str
    title: str
    module: str
    description: str
    priority: str
    status: str
    github_issue_number: Optional[int] = None
    github_issue_url: Optional[str] = None
    created_at: str
    updated_at: str


class MetricEventType(str, Enum):
    """Tipos de eventos anônimos permitidos no coletor de métricas."""

    tab_view = "tab_view"
    lesson_completed = "lesson_completed"
    playground_run = "playground_run"
    certificate_issued = "certificate_issued"


ALLOWED_METRIC_EVENTS: tuple[str, ...] = tuple(e.value for e in MetricEventType)
ALLOWED_METRIC_TABS: tuple[str, ...] = (
    "inicio",
    "aulas",
    "glossario",
    "playground",
    "melhorias",
)
ALLOWED_METRIC_LANGS: tuple[str, ...] = ("pt", "es", "en")

MAX_METRIC_META_BYTES = 512

_ANON_ID_RE = re.compile(r"^usr_[a-f0-9]{8,16}$")
_TRACK_ID_RE = re.compile(r"^[a-z][a-z0-9_-]{0,31}$")
_LESSON_ID_RE = re.compile(r"^[a-z0-9_-]{1,32}$")
_ERROR_TYPE_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_]{0,63}$")


def _validate_track_value(value: str) -> str:
    if not isinstance(value, str) or not _TRACK_ID_RE.fullmatch(value):
        raise ValueError("Identificador de trilha inválido.")
    return value


class TabViewMeta(BaseModel):
    """Metadados permitidos para o evento tab_view."""

    model_config = ConfigDict(extra="forbid")

    tab: Literal["inicio", "aulas", "glossario", "playground", "melhorias"]
    lang: Optional[Literal["pt", "es", "en"]] = None


class LessonCompletedMeta(BaseModel):
    """Metadados permitidos para o evento lesson_completed."""

    model_config = ConfigDict(extra="forbid")

    track: str = "python"
    lesson_id: str
    lang: Optional[Literal["pt", "es", "en"]] = None

    @field_validator("track")
    @classmethod
    def check_track(cls, value: str) -> str:
        return _validate_track_value(value)

    @field_validator("lesson_id")
    @classmethod
    def check_lesson_id(cls, value: str) -> str:
        if not isinstance(value, str) or not _LESSON_ID_RE.fullmatch(value):
            raise ValueError("Identificador de aula inválido.")
        return value


class PlaygroundRunMeta(BaseModel):
    """Metadados permitidos para o evento playground_run."""

    model_config = ConfigDict(extra="forbid")

    success: StrictBool
    error_type: Optional[str] = None
    lang: Optional[Literal["pt", "es", "en"]] = None

    @field_validator("error_type")
    @classmethod
    def check_error_type(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        if not isinstance(value, str) or not _ERROR_TYPE_RE.fullmatch(value):
            raise ValueError("Tipo de erro inválido.")
        return value

    @model_validator(mode="after")
    def check_consistency(self) -> "PlaygroundRunMeta":
        if self.success and self.error_type is not None:
            raise ValueError("error_type não deve ser informado quando success é true.")
        return self


class CertificateIssuedMeta(BaseModel):
    """Metadados permitidos para o evento certificate_issued."""

    model_config = ConfigDict(extra="forbid")

    track: str = "python"
    lang: Literal["pt", "es", "en"]

    @field_validator("track")
    @classmethod
    def check_track(cls, value: str) -> str:
        return _validate_track_value(value)


_META_SCHEMA_BY_EVENT: dict[MetricEventType, type[BaseModel]] = {
    MetricEventType.tab_view: TabViewMeta,
    MetricEventType.lesson_completed: LessonCompletedMeta,
    MetricEventType.playground_run: PlaygroundRunMeta,
    MetricEventType.certificate_issued: CertificateIssuedMeta,
}


def _compact_json_bytes(data: dict[str, Any]) -> bytes:
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


class MetricEventCreate(BaseModel):
    """Payload estrito de ingestão de métricas anônimas (POST /api/metrics)."""

    model_config = ConfigDict(extra="forbid")

    event_type: MetricEventType
    anon_id: str
    meta: dict[str, Any] = Field(default_factory=dict)

    @field_validator("anon_id")
    @classmethod
    def check_anon_id(cls, value: str) -> str:
        if not isinstance(value, str) or not _ANON_ID_RE.fullmatch(value):
            raise ValueError(
                "anon_id inválido: deve seguir o padrão ^usr_[a-f0-9]{8,16}$."
            )
        return value

    @model_validator(mode="after")
    def check_meta_schema_and_size(self) -> "MetricEventCreate":
        if len(_compact_json_bytes(self.meta)) > MAX_METRIC_META_BYTES:
            raise ValueError(
                f"Payload meta_json excede o limite de {MAX_METRIC_META_BYTES} bytes."
            )

        schema_cls = _META_SCHEMA_BY_EVENT[self.event_type]
        try:
            validated_meta = schema_cls.model_validate(self.meta)
        except ValidationError as exc:
            first_err = exc.errors()[0] if exc.errors() else {}
            raw_msg = str(first_err.get("msg", "Metadados inválidos."))
            clean_msg = raw_msg.replace("Value error, ", "")
            loc = ".".join(str(p) for p in first_err.get("loc", ()))
            detail = f"meta.{loc}: {clean_msg}" if loc else f"meta inválido: {clean_msg}"
            raise ValueError(detail) from exc

        normalized = validated_meta.model_dump(exclude_none=True)
        if len(_compact_json_bytes(normalized)) > MAX_METRIC_META_BYTES:
            raise ValueError(
                f"Payload meta_json excede o limite de {MAX_METRIC_META_BYTES} bytes."
            )
        self.meta = normalized
        return self

    def to_meta_json(self) -> str:
        """Serializa os metadados normalizados em JSON compacto."""
        return json.dumps(self.meta, ensure_ascii=False, separators=(",", ":"))


class PlaygroundRunsSummary(BaseModel):
    """Resumo agregado de execuções do Playground."""

    total: int
    success: int
    error: int
    errors_by_type: dict[str, int]


class CertificatesSummary(BaseModel):
    """Resumo agregado de certificados emitidos por trilha e idioma."""

    total: int
    by_track: dict[str, int]
    by_language: dict[str, int]


class MetricsSummary(BaseModel):
    """Resumo administrativo agregado das métricas anônimas da plataforma."""

    total_events: int
    unique_users: int
    events_by_type: dict[str, int]
    lessons_completed: dict[str, int]
    tab_views: dict[str, int]
    playground_runs: PlaygroundRunsSummary
    certificates: CertificatesSummary
