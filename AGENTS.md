# Research branch: Unity Ontology and Ossie inspection

This branch is the second controlled external-ontology experiment for Knowledge Inspector. The immediate assignment is to **run the experiment in [docs/research/UNITY_ONTOLOGY_EXPERIMENT.md](docs/research/UNITY_ONTOLOGY_EXPERIMENT.md)** and report evidence, not implement product changes.

The NVIDIA run is complete; its findings are in [docs/research/OSSIE_AUTO_ONTOLOGY_FINDINGS.md](docs/research/OSSIE_AUTO_ONTOLOGY_FINDINGS.md). Its original handoff remains on the research/ossie-auto-ontology branch at fcab106. Do not restart it, use its private fixture, or stop its containers as part of this assignment.

- Ossie only; inspect independently produced representations and explicit source mappings. No provider runtime integration, new ontology formats, ontology generation/repair or coverage evaluation within KI.
- Run offline checks first, then the pinned Unity local demonstration and actual export/inspection tasks where feasible. No paid model calls needed. No fabricated bindings or identities; distinguish representation gaps from KI blockers.
- Read the experiment plan and linked repository contracts and roadmap. Use the existing loader and UI, do not silently change production behavior or acceptance policy. Propose requirements and roadmap refinements from measured tasks, not new component designs by default.
- Keep new experimental data, outputs, and local credentials outside the public repository. Commit only the scrubbed findings note (and narrowly scoped public-fixture tests if useful) to this branch. Never merge to main. Stop after reporting results and proposed next steps; do not start a separate RIGOR/Palantir experiment or install commercial services.

The owner can run local tools and Docker. Keep the local environment isolated, stop only own experimental services after use, and never delete existing volumes.