# Sample account epic

Users of the sample app cannot manage their own accounts. Every change of email or display name becomes a support
request. This epic delivers sign-in and a profile page so users make routine changes themselves.

## Goals

- Users sign in with email and password.
- Users edit their display name and email on a profile page.

## Risks

- The existing user table has duplicate emails that block a unique sign-in key.
- Support staff need a fallback while the profile page rolls out.
