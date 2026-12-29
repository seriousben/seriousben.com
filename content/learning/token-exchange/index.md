---
title: "Token Exchange"
date: 2026-12-29
summary: "Who is who in OAuth token exchange: subject, actor, the act claim, and when an exchange is delegation or impersonation."
tags: ["identity", "oauth", "token-exchange"]
toc: true
---

Token exchange lets a client bring one token to an authorization server and walk away with another: for a different audience, a different scope, or a different trust domain. The request is short. The part worth learning is who is who in the token that comes back.

This page walks through OAuth 2.0 token exchange, [RFC 8693](https://www.rfc-editor.org/rfc/rfc8693.html). It starts with the four roles, runs a request both ways, and ends with a handful of checks and a place for your notes.

## Who is in the room

Four roles matter in an exchange, and none of them has to be the same party as another. Keeping them apart is the whole exercise.

- **Client** — the app that calls the token endpoint. It authenticates with its own credentials; `client_id` names it.
- **Subject** — the party on whose behalf the request is made. It travels in `subject_token`, usually a signed-in user.
- **Actor** — the party acting for the subject. It travels in `actor_token`, and it is optional.
- **Authorization server** — validates the tokens, applies policy, and issues the new one. RFC 8693 gives it the security token service (STS) role.

{{< tx-diagram >}}

The subject and the actor are separate claims in the token that comes out, and the requesting client is separate again:

> The entity that makes the request to exchange tokens is considered the client in the context of the token exchange interaction. However, that does not restrict usage of this profile to traditional OAuth clients. An OAuth resource server, for example, might assume the role of the client during token exchange…
>
> — [RFC 8693 §1](https://www.rfc-editor.org/rfc/rfc8693.html#section-1)

## The request

A token exchange is one `POST` to the authorization server's token endpoint, with the ordinary client authentication and these parameters:

- `grant_type` — `urn:ietf:params:oauth:grant-type:token-exchange`
- `subject_token` — required. The token that identifies the subject.
- `subject_token_type` — required. What kind of token that is, e.g. `urn:ietf:params:oauth:token-type:access_token`.
- `actor_token` — optional. The token that identifies the actor.
- `actor_token_type` — required when `actor_token` is present.
- `resource` — optional. Where the new token will be used.
- `audience` — optional. The logical name of the target, when there is one.
- `scope` — optional. What the new token should allow.
- `requested_token_type` — optional. The kind of token you want back.

> actor_token: OPTIONAL. A security token that represents the identity of the acting party. Typically, this will be the party that is authorized to use the requested security token and act on behalf of the subject.
>
> — [RFC 8693 §2.1](https://www.rfc-editor.org/rfc/rfc8693.html#section-2.1)

## Run one

Pick what the client sends. The authorization server validates it and issues the token on the right.

{{< tx-demo >}}

## The act claim

The issued token can carry an `act` claim: an object whose members identify the party acting for the subject.

> The "act" (actor) claim provides a means within a JWT to express that delegation has occurred and identify the acting party to whom authority has been delegated.
>
> — [RFC 8693 §4.1](https://www.rfc-editor.org/rfc/rfc8693.html#section-4.1)

With no actor token there is no `act`, and the exchange is impersonation. With an actor token the token becomes composite: subject and actor together.

> delegation is impossible with only a "subject_token" and no "actor_token"
>
> — [RFC 8693 Appendix A.1](https://www.rfc-editor.org/rfc/rfc8693.html#appendix-A.1)

```json
{
  "sub": "alice",
  "act": { "sub": "agent-7" },
  "aud": "https://api.example.com/orders",
  "client_id": "orders-dashboard"
}
```

A subject token can also say who is allowed to act for its subject:

> The "may_act" claim makes a statement that one party is authorized to become the actor and act on behalf of another party.
>
> — [RFC 8693 §4.4](https://www.rfc-editor.org/rfc/rfc8693.html#section-4.4)

## When the actor chains

If a service exchanges a token that already records an actor, the issued `act` nests:

```json
{
  "sub": "alice",
  "act": {
    "sub": "service-a",
    "act": { "sub": "service-b" }
  }
}
```

> The outermost "act" claim represents the current actor while nested "act" claims represent prior actors.
>
> — [RFC 8693 §4.1](https://www.rfc-editor.org/rfc/rfc8693.html#section-4.1)

> For the purpose of applying access control policy, the consumer of a token MUST only consider the token's top-level claims and the party identified as the current actor by the "act" claim.
>
> — [RFC 8693 §4.1](https://www.rfc-editor.org/rfc/rfc8693.html#section-4.1)

## Check yourself

{{< tx-quiz >}}

## Your notes

Select any text on this page and press **Annotate** to keep it with a note or a question. When you are done, copy all your annotations as a prompt for an LLM. If a note is about the site itself, tick *could apply to the whole blog*.

{{< annotate >}}

## References

- [RFC 8693 — OAuth 2.0 Token Exchange](https://www.rfc-editor.org/rfc/rfc8693.html)
- [RFC 6749 — The OAuth 2.0 Authorization Framework](https://www.rfc-editor.org/rfc/rfc6749.html)
- [RFC 7519 — JSON Web Token (JWT)](https://www.rfc-editor.org/rfc/rfc7519.html)
- [RFC 7662 — OAuth 2.0 Token Introspection](https://www.rfc-editor.org/rfc/rfc7662.html)
- [RFC 9449 — OAuth 2.0 Demonstrating Proof of Possession (DPoP)](https://www.rfc-editor.org/rfc/rfc9449.html)
