# Profile Page UI and Persistence

The `/profile/setup` page is no longer treated as a one-time onboarding screen. It loads the authenticated user's saved profile from `GET /users/:id`, hydrates every editable field, and switches the page copy to an edit-oriented "Profile" workspace when saved data exists.

The profile form keeps the existing three logical sections so candidates can move through core identity, experience/projects, and education/social details without losing context. A persistent "Save changes" action is available in the page header, and the final step action uses the same save path.

On save, the frontend sends the full editable profile to `PATCH /users/profile`, including empty relational arrays so users can remove saved experience, project, or education rows. The backend reconciles those relational rows by id, preserving stable row identifiers for existing entries and creating new rows only for new items.
