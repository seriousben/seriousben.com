+++
date = "2026-12-23T13:10:00Z"
publishDate = "2026-12-23T13:10:00Z"
title = "Tests as data"
originalUrl = "https://martinfowler.com/articles/tests-as-data.html"
comment = """
i think i would go further with the ai native test pyramid: each subsystem/service can have contract tests with mocked dependencies for a fast feedback loop, and each subsystem/service has its own customer tests run on a real environment. use the tooling and primitives needed to build those tests to help an agent do non deterministic tests efficiently - a new type of test, LLM driven fuzzing.

as part of a code contribution, a merge request or pull request, spin off smaller ephemeral sandboxes/environments to run those full customer tests and the LLM driven fuzzing tests in.

capture agent learnings from the LLM driven fuzzing tests and feed them into the knowledge system or tickets, so the system gets more robust and secure over time"""
+++

### My thoughts

i think i would go further with the ai native test pyramid: each subsystem/service can have contract tests with mocked dependencies for a fast feedback loop, and each subsystem/service has its own customer tests run on a real environment. use the tooling and primitives needed to build those tests to help an agent do non deterministic tests efficiently - a new type of test, LLM driven fuzzing.

as part of a code contribution, a merge request or pull request, spin off smaller ephemeral sandboxes/environments to run those full customer tests and the LLM driven fuzzing tests in.

capture agent learnings from the LLM driven fuzzing tests and feed them into the knowledge system or tickets, so the system gets more robust and secure over time

Read the article: [Tests as data](https://martinfowler.com/articles/tests-as-data.html)
