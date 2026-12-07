"""`/reading/v1/*`: readings evaluated over the Source capture (reading contract v1 §3).

Served by the Source service. Every read names the Source context (`session`
and `generation`) and, except `/readings`, a `reading` the session holds. All
are GET; nothing accepts a reading, a path or SQL.
"""
from __future__ import annotations

import json

from adapters.source.model import MAX_PAGE, SourceError

ROUTES = {
    "/reading/v1/readings": set(),
    "/reading/v1/catalogue": {"reading", "limit", "offset"},
    "/reading/v1/things": {"reading", "concept", "identifier", "limit", "offset"},
    "/reading/v1/thing": {"reading", "id"},
    "/reading/v1/links": {"reading", "thing", "relationship", "role", "limit", "offset"},
    "/reading/v1/selection": {"reading", "thing"},
    "/reading/v1/backed": {"reading", "record"},
}


def parameter(query, key, default=None):
    values = query.get(key)
    if values is None:
        if default is None:
            raise SourceError("missing_parameter", detail=key)
        return default
    if len(values) != 1 or not values[0]:
        raise SourceError("invalid_parameter", detail=key)
    return values[0]


def window(query):
    try:
        limit, offset = int(parameter(query, "limit", "50")), int(parameter(query, "offset", "0"))
    except ValueError as failure:
        raise SourceError("invalid_pagination") from failure
    if not 1 <= limit <= MAX_PAGE or not 0 <= offset <= 1_000_000:
        raise SourceError("pagination_limit_exceeded")
    return limit, offset


def dispatch(manager, path, query):
    if path not in ROUTES:
        raise SourceError("reading_route_not_found", 404)
    if set(query) - ({"session", "generation"} | ROUTES[path]):
        raise SourceError("unknown_parameter")
    token, generation = parameter(query, "session"), parameter(query, "generation")
    with manager.lease(token, generation) as (context, reader, db):
        evaluators = manager.evaluators(token)
        with reader.operation(db):
            if path == "/reading/v1/readings":
                for evaluator in evaluators.values():
                    evaluator.prepare(db)
                return {"context": context, "data": {"readings": [e.describe() for e in evaluators.values()]}}
            evaluator = evaluators.get(parameter(query, "reading"))
            if evaluator is None:
                raise SourceError("reading_not_found", 404)
            evaluator.prepare(db)
            if not evaluator.accepted:
                raise SourceError("reading_rejected", 422)
            evaluator.bind(db)
            # One answer runs under Source's per-operation budget, however
            # many tables it reads; each count is cut to what is left.
            with reader._capped(reader.query_seconds, reader.vm_steps):
                data = answer(evaluator, path, query)
            return {"context": evaluator.context(context), "data": data}


def answer(evaluator, path, query):
    if path == "/reading/v1/catalogue":
        limit, offset = window(query)
        return evaluator.catalogue(limit, offset)
    if path == "/reading/v1/things":
        limit, offset = window(query)
        identifier = None
        if "identifier" in query:
            raw = parameter(query, "identifier")
            if len(raw.encode("utf-8")) > 16 * 1024:
                raise SourceError("invalid_identifier")
            try:
                identifier = json.loads(raw)
            except (ValueError, RecursionError) as failure:
                raise SourceError("invalid_identifier") from failure
        return evaluator.things_window(parameter(query, "concept"), identifier, limit, offset)
    if path == "/reading/v1/thing":
        return evaluator.thing(evaluator.resolve_thing(parameter(query, "id")), detail=True)
    if path == "/reading/v1/links":
        limit, offset = window(query)
        role = parameter(query, "role")
        if not role.isdigit() or len(role) > 3:
            raise SourceError("invalid_parameter", detail="role")
        return evaluator.links_of(parameter(query, "thing"), parameter(query, "relationship"), int(role), limit, offset)
    if path == "/reading/v1/selection":
        return evaluator.selection(parameter(query, "thing"))
    return evaluator.backed(parameter(query, "record"))
