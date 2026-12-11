# Project conventions

- Decap custom widgets use React style objects, not CSS strings, because Decap's `h` renders React elements.
- Initialize Decap after registering custom widgets; upload gallery media via the widget's `onPersistMedia` prop with the field's `media_folder`/`public_folder` so files commit with the entry exactly like native image uploads.
- Field-level `media_folder` values in the admin config start with `/` because Decap resolves relative ones against the content file's folder.- The `multiimage` admin widget adds photos to the field value right after selection, because photos left pending were silently dropped when the editor clicked Publish.
- The public gallery hides photos whose file fails to load, because `autoCount` can exceed the numbered files actually in `public/fotos/<year>`.

- HEIC conversion is shared by both admin widgets, serialized, and decoded as JPEG before persistence; use the pinned modern decoder with the legacy decoder only as fallback to avoid memory pressure and invalid files.
