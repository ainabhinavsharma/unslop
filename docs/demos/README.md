# Dashboard demo recording

The Content Intelligence Dashboard walkthrough is generated from the shipped application, not a static mock-up.

## What it records

The recording script creates a temporary, fictional Northstar Studio project and a temporary sample website. It opens the actual dashboard in Chromium and demonstrates:

1. Opening the site-page inventory and editing a page draft.
2. Saving the draft and reviewing the resulting sections.
3. Creating and comparing a headline variation, then promoting it.
4. Approving the current sections.
5. Inspecting claims/evidence, filling the guided business research editor, switching to the original competitor messaging comparison, and reviewing the optional AI provider controls.
6. Publishing approved copy into a mapped Markdown-compatible sample content file.

All sample business and evidence data is fictional and exists only to demonstrate the workflow. Nothing is copied into an external website.

## Watch the video

The GitHub Actions workflow creates:

- `content-dashboard-walkthrough.mp4` — the rendered browser recording, linked from the repository README.

**Watch the video:** [Content Intelligence Dashboard walkthrough](content-dashboard-walkthrough.mp4). The recording job completed successfully and committed the MP4 to this folder.

## Re-record the demo

In GitHub, open **Actions → Record Content Intelligence Dashboard demo → Run workflow**. The workflow installs the required browser and video tools, runs the script, then uploads the MP4 as a review artifact. Updating the checked-in video is a separate maintainer decision.

To record locally from the Pagegrove repository root:

```bash
npm install --no-save --package-lock=false playwright
npx playwright install chromium
# Install ffmpeg using your operating system's package manager.
node scripts/record-content-dashboard-demo.mjs
```

The video is a product walkthrough using test data, not a customer testimonial, a hosted production deployment or a guarantee that all third-party websites will work without project-specific setup.
