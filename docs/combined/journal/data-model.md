# Data Model — Accomplishments Journal

**Version:** 1.0, 20 Nov 2026. Logical model; physical types follow the stack ruling (`decisions.md`).

## Entities

### users
| field | notes |
|---|---|
| id | primary key |
| display_name | public name (e.g. "Christopher Fornesa") |
| slug | public page path segment, unique |
| created_at | |

### entries
| field | notes |
|---|---|
| id | primary key |
| user_id | owner |
| date | the day the work belongs to (not the draft date) |
| title | short outcome title |
| body | outcome-first text (FR-8) |
| status | `draft` / `published` / `removed` |
| taste_note | optional: chose / rejected / why, one line each |
| provenance | source id + run id or conversation marker |
| created_at / updated_at | |

### entry_links
| id | entry_id | label | url | kind (`evidence` / `reference` / `video`) | position | — ordered list per entry (FR-23, FR-24) |

### entry_media
| id | entry_id | storage_key | alt_text | caption | position | created_at | — images only; the file lives in product storage, the row in the store (FR-24) |

### entry_tags (join)
| entry_id | tag_id | — many tags per entry (FR-3) |

### tags
| id | user_id | name | colour/shape coding for the page |

### milestones
| id | user_id | date_label | title | body | — `date_label` allows "2020", "2020–2024", "Jan 2024" for pre-calendar items (FR-16) |

### keywords
| id | user_id | term | era (`past` / `current` / `future`) | — skill/theme words only, never job titles or company names |

### resume_versions
| id | user_id | text | word_count | created_at | active flag | — recomposition adds a version; the active one renders (FR-17, FR-22) |

### taste_standards
| id | user_id | text | — the user's standing judgment rules |

### sources
| id | user_id | kind (`github` / `conversation` / later) | external_ref | credential_ref (secret store key, never the secret) |

### runs
| id | user_id | kind (`nightly` / `resume` / `github-sync`) | window_start / window_end | drafts_created | notes | created_at |

## Invariants

1. A `published` entry is never edited in place by a run; edits create a visible updated_at and keep provenance.
2. Tag rename = one update on `tags`, zero edits on entries (FR-3).
3. Resume word_count is computed at write time and rejected above the cap (~550).
4. Deleting a draft is a hard delete; removing a published entry sets status `removed` (kept for audit, never rendered).
5. Full export = every table for one user as JSON (NFR-1).
6. One fact store: the My Own Making profile. This model holds no copy of profile facts. Entries change the profile only through a visible proposal that the user accepts (C-007).
