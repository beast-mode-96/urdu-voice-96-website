# Urdu Voice 96 — Website (Public)

Public website for Urdu Voice 96, an Urdu voice engine in development:
correct Urdu pronunciation with consent-first voice cloning, built for
children's learning first. Sub-project: Clone Voice 96.

Honest status: in development, Phase 0 listening test in progress.
Nothing here is for sale yet.


The public word checker is intentionally public and is not identity authentication: its browser origin and per-isolate request limit are abuse controls only. Request bodies are bounded, short Urdu words only, no extra fields, no private voice operations based on Origin. The private sealed validator requires its existing server-only token; voice action checks fail closed until a real atomic consumer exists. The checker keeps the full dictionary server-side and returns labelled candidates only; unmarked ambiguous قسم requests ask for vowel marks. No native acoustic/vocoder weights or live deployment are claimed.

Public runtime added for letter-name board, candidate word search, menu, status and static-only offline shell. It does not synthesize speech; existing referenced sample recordings and branded install icon remain private/deployment assets, and the public manifest intentionally has no invented icon. Device installation is pending real testing. Public site must be bundled by authorized Worker deployment to activate lookup.
