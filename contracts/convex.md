# Convex table shapes (frozen at spike A)

Owner is always derived from authenticated identity. Never trust an owner id from the client.

## users
identity, interests, language, nudge settings, consent flags

## journeys
owner, origin, destination, mode, baseline route, selected route, status, timestamps

## places
provider ID, coordinates, category, title, evidence IDs, verified access status

## evidence
URL, title, excerpt, retrievedAt, place ID

## discoveries
owner, journey, place, photo storage ID, observed fact, evidence IDs, reflection, timestamp
embedding, embedding model, embedding dimension: omitted until D1 picks a provider

## events
journey, event ID, type, timestamp, outcome. Minimal retention. No raw continuous location.

## Indexes
owner, journey, place

## Vector index
Not created in spike A. No approved embedding provider or dimension. Keyword / place retrieval only, labelled in the UI.
