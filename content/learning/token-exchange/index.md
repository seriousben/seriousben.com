---
title: "Token Exchange"
date: 2026-12-29
summary: "Who is who in OAuth token exchange: subject, actor, the act claim, and when an exchange is delegation or impersonation."
tags: ["identity", "oauth", "token-exchange"]
toc: true
---

Token exchange lets a client bring one token to an authorization server and walk away with another: for a different audience, a different scope, or a different trust domain. The request is short. The part worth learning is who is who in the token that comes back.

This page walks through OAuth 2.0 token exchange, [RFC 8693](https://www.rfc-editor.org/rfc/rfc8693.html). It starts with the four roles, shows why a client exchanges a token and where that happens in the wild, what an actor token adds, runs a request both ways, and ends with a handful of checks and a place for your notes.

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

## Why exchange at all

A token says who it is for (`aud`), what it allows (`scope`), and who issued it. A resource server checks all three. Exchange is how a client turns a token from one server into a token another server will accept: same subject, different audience, often less scope.

- **The wrong audience.** The orders dashboard holds an access token minted for `orders-api`. To call `billing-api` it exchanges, and the new token's `aud` is billing. One token accepted by every API in the company is a token any leaked log line can replay everywhere.
- **Another trust domain.** A client in one company calls an API in another. The token its own provider issued means nothing there, so an authorization server exchanges it for one the other domain accepts.
- **Less scope.** A report job is handed a token with `orders.read orders.write`. It exchanges it for one that only allows `orders.read`.
- **Acting for someone.** An agent service holds Alice's session token and must call the orders API for her. An exchange gives a token for that API whose subject is still Alice.

## In the wild

Where deployments actually use it, with an example of what each exchange sends. The examples name the target with `audience`; a server that takes the service URI instead uses `resource=https://...`.

**Behind an API gateway.** The gateway exchanges the token it received on every request. The broad token the user signed in with stays at the gateway; each upstream service gets a token minted for its own audience with only the scopes the call needs.

```text
POST /token HTTP/1.1
Host: as.example.com
Authorization: Basic <gateway client credentials>
Content-Type: application/x-www-form-urlencoded

grant_type=urn:ietf:params:oauth:grant-type:token-exchange
&subject_token=<alice's token for the gateway>
&subject_token_type=urn:ietf:params:oauth:token-type:access_token
&audience=orders-api
&scope=orders.read
```

Issued: `sub` alice, `aud` orders-api, `client_id` the gateway, `scope` orders.read.

**An agent acting for a user.** An agent platform keeps the user's long-lived grant in one place and, for each action, exchanges it for a short-lived token for one service. The agent never holds the long-lived credential. Where the target must tell the agent from the person, the exchange carries the agent as actor.

```text
POST /token HTTP/1.1
Host: as.example.com
Authorization: Basic <agent platform client credentials>
Content-Type: application/x-www-form-urlencoded

grant_type=urn:ietf:params:oauth:grant-type:token-exchange
&subject_token=<alice's stored grant>
&subject_token_type=urn:ietf:params:oauth:token-type:access_token
&actor_token=<agent-7's own token>
&actor_token_type=urn:ietf:params:oauth:token-type:jwt
&audience=calendar-api
```

Issued: `sub` alice, `act` `{ "sub": "agent-7" }`, `aud` calendar-api, `client_id` the agent platform.

**An agent proving who it is.** A job or agent presents the token its runtime already issued (a CI job token, a cloud workload identity) and exchanges it for an application token, instead of storing a client secret.

```text
POST /token HTTP/1.1
Host: as.example.com
Authorization: Basic <the job's client credentials>
Content-Type: application/x-www-form-urlencoded

grant_type=urn:ietf:params:oauth:grant-type:token-exchange
&subject_token=<the job's own token>
&subject_token_type=urn:ietf:params:oauth:token-type:jwt
&audience=orders-api
&scope=orders.read
```

Issued: `sub` the job, `aud` orders-api, no `act`: it acts for itself.

**Between two domains.** A client in one company's domain calls a partner's API. Each side's authorization server exchanges the token across the boundary rather than sharing signing keys or sessions.

```text
POST /token HTTP/1.1
Host: partner.example.com
Authorization: Basic <client credentials>
Content-Type: application/x-www-form-urlencoded

grant_type=urn:ietf:params:oauth:grant-type:token-exchange
&subject_token=<token issued by our-domain.example.com>
&subject_token_type=urn:ietf:params:oauth:token-type:jwt
&audience=partner-api
```

Issued: the same `sub`, `iss` the partner server, `aud` partner-api.

**Support impersonation.** A support tool is allowed to make a token for Alice, for a few minutes, to see what she sees. It asks with a token that names Alice and no actor token: the issued token is Alice, and the support tool shows only as `client_id`.

```text
POST /token HTTP/1.1
Host: as.example.com
Authorization: Basic <support tool client credentials>
Content-Type: application/x-www-form-urlencoded

grant_type=urn:ietf:params:oauth:grant-type:token-exchange
&subject_token=<a token that names alice>
&subject_token_type=urn:ietf:params:oauth:token-type:access_token
&audience=orders-api
```

Issued: `sub` alice, no `act`, `client_id` the support tool, and a lifetime measured in minutes.

RFC 8693 defines the request; what each authorization server allows is policy. In practice exchange is often restricted to one domain and a short list of trusted clients, and support for an actor token and the `act` claim is newer than plain audience and scope narrowing.

## What the actor token adds

Alice asks an assistant to cancel order 42. The service holding her session calls the orders API.

Without an actor token, the new token says Alice and nothing else:

```json
{
  "sub": "alice",
  "aud": "https://api.example.com/orders",
  "client_id": "assistant-service"
}
```

The orders API cannot tell whether Alice clicked Cancel or an automated service did. The audit line says Alice did it.

With an actor token issued for `agent-7`, the token names both:

```json
{
  "sub": "alice",
  "act": { "sub": "agent-7" },
  "aud": "https://api.example.com/orders",
  "client_id": "assistant-service"
}
```

Now the API knows Alice is the subject and agent-7 acted. Policy can be written on that: people may refund an order, agents may only cancel one. The audit line names who acted and who it was for.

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

### audience or resource?

Both say where the token will be used, and either may be sent more than once. `resource` is the URI of the service itself, the same URL the client will call, and the authorization server maps that URI to its policy. `audience` is a logical name that both the client and the server understand: a client identifier, an entity identifier, an issuer name. Send `resource` when you know the target's URL and the server takes URIs; send `audience` when the server knows the target by name. Many servers accept only one of the two. Either way the result lands in the token's `aud` claim.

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
  },
  "client_id": "gateway-service"
}
```

> The outermost "act" claim represents the current actor while nested "act" claims represent prior actors.
>
> — [RFC 8693 §4.1](https://www.rfc-editor.org/rfc/rfc8693.html#section-4.1)

Three hops deep the chain is still kept: the new actor goes in front and the old `act` becomes its `act`. Issuing a composite token is still policy: the server can refuse the exchange, or issue a token without the history.

> For the purpose of applying access control policy, the consumer of a token MUST only consider the token's top-level claims and the party identified as the current actor by the "act" claim.
>
> — [RFC 8693 §4.1](https://www.rfc-editor.org/rfc/rfc8693.html#section-4.1)

That rule is why an access policy cannot be “agent X may not reach API 2 through API 1” at API 2: it would have to read history. Such a policy sits at the authorization server, which sees the whole chain and can refuse API 1's exchange for API 2.

## The client is not an actor

A client that exchanges a token authenticates as itself, and the issued token may record that in `client_id`:

> The "client_id" claim carries the client identifier of the OAuth 2.0 client that requested the token.
>
> — [RFC 8693 §4.3](https://www.rfc-editor.org/rfc/rfc8693.html#section-4.3)

`client_id` is not an entry in `act`. `act` is about who is acting for the subject, and the server puts there only what it was asked to record: the party in the actor token, plus the earlier actors already carried by the subject token.

So do not append the client to `act` just because it performed the exchange. An exchange with no actor token issues a token with the subject and no `act`: the client shows up in `client_id`, and nothing claims it acted on the subject's behalf. When a hop should leave its name in the chain, that hop sends an actor token that identifies it, not its `client_id`.

## What the server must trust

Exchange is a policy decision as much as a protocol one. Before issuing a token, the authorization server has to know three things.

- **Who is asking.** The client authenticates with its own credentials. Without that, anyone holding a stolen token could exchange it.

> client authentication allows for additional authorization checks by the STS as to which entities are permitted to impersonate or receive delegations from other entities.
>
> — [RFC 8693 §2.1](https://www.rfc-editor.org/rfc/rfc8693.html#section-2.1)

- **That the tokens are valid.** It validates the subject token and, when sent, the actor token for their declared types: signature, issuer, expiry, audience. A token issued by another domain means a trust relationship with that issuer — its keys or an introspection endpoint — and a policy that accepts it.
- **That this exchange is allowed.** Which client may get a token for which audience and scope, and for whom. A `may_act` claim in the subject token is the subject's own statement that a party may act for it.

The RFC leaves the trust model to the deployment — how keys are shared, which issuers are accepted, whether tokens must be sender-constrained — so two servers that both implement token exchange can accept very different exchanges.

## Check yourself

{{< tx-quiz >}}

## Your notes

Select any text on this page and press **Annotate** to keep it with a note or a question. When you are done, copy all your annotations as a prompt for an LLM. If a note is about the style or design of the blog itself, tick *could apply to the whole blog's style*.

{{< annotate >}}

## References

- [RFC 8693 — OAuth 2.0 Token Exchange](https://www.rfc-editor.org/rfc/rfc8693.html)
- [RFC 6749 — The OAuth 2.0 Authorization Framework](https://www.rfc-editor.org/rfc/rfc6749.html)
- [RFC 7519 — JSON Web Token (JWT)](https://www.rfc-editor.org/rfc/rfc7519.html)
- [RFC 7662 — OAuth 2.0 Token Introspection](https://www.rfc-editor.org/rfc/rfc7662.html)
- [RFC 9449 — OAuth 2.0 Demonstrating Proof of Possession (DPoP)](https://www.rfc-editor.org/rfc/rfc9449.html)
