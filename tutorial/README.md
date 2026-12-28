# Your first Pagegrove website

You run a fictional pottery studio. Two friends want to know what the class costs and whether they need to bring anything. Start with the original page. When you finish, they should be able to calculate ₹1,800 for two people and save a visit plan on their phone.

## Open the kit

1. Install [Node.js](https://nodejs.org/) version 22 or newer. Choose the current LTS installer. Close and reopen any terminal windows after installation.
2. Extract the ZIP into a writable folder. Keep all the files together. On Windows, double-click **PRACTICE.cmd**. Windows might hide the last part of its name. On macOS or Linux, open a terminal in the extracted folder and run `node tutorial/start.mjs --open`.
3. Leave the terminal window open. If your usual browser doesn't open or can't record, copy the full address starting with `http://127.0.0.1:` into desktop Chrome or Edge. The address can change on each launch.
4. Click **Install & start practice**. It installs the skill inside the practice website and prepares an example project with sample research, positioning and sitemap. That setup is specific to this fictional exercise. Your personal agent settings stay unchanged.

## Try the screens in order

| Screen | What to do | How to check |
| --- | --- | --- |
| Original | Press Get started. Switch to Phone. | The link returns to the top. The cards are wider than the phone. |
| Design | Read Business brief. Open Design review, compare alternatives, select Decision table and enter a reason. | Choose direction records your decision. It leaves the website alone. |
| Edit | Open Homepage and press Copy sample text. Click inside Content editor. Select all with Ctrl+A, paste with Ctrl+V and save the draft. Use Command on Mac. | Scroll to Section approvals. The heading and the second section need separate decisions. |
| Approvals | Read each section and click Approve. Select Publish approved copy and confirm. | Look for a confirmation naming home.md. Only Homepage is connected to a site file in this exercise. |
| Compare | Switch between Original, Published text and Studio layout. | Published text uses the old design. Studio layout applies the supplied example design to the same text. |
| Test | Press + to set two guests, save the visit plan and switch to Phone. | The total stays at ₹1,800. The text file contains the plan. The site takes no bookings or payments. |
| Deploy | Choose Deploy locally, then Open website. Return to the guide and download index.html. | Open the downloaded file offline and check the counter again. |
| Record | Click Create video, leave the tab visible for about 15 seconds and play the result. Select Download video. | Look in Downloads for a new MP4 or WebM. It contains the three website views with captions, without sound or screen sharing. |

If clipboard access is blocked, select the text in the popup, copy it and press Escape. Keep one line starting with `# ` for the title and one starting with `## ` for the second section. The practice template renders the first two nonempty lines as the title and introduction. It treats the remaining lines as headings or paragraphs. Prices, place, schedule, calculator and illustration are fixed examples. Keep your wording consistent with those details.

## Change the headline and make another video

1. Return to Edit and open Homepage. Click Variations. Select Headline, press Copy alternate title, paste it into New version and save the variation.
2. Click Use this version and confirm. Review the changed section again. Unchanged sections retain their approvals. If Publish is unavailable, inspect the claim alerts and pending approvals. Correct unsupported wording. Never approve something merely to clear a warning.
3. Publish the copy. Open Compare, choose Studio layout and check the title. Deploy locally again to rebuild the separate preview. Download the new file if you want an updated offline copy.
4. Open Record, select Create video and save another take. Download your previous clip first. The player keeps only the latest take until you close or reload the page. Video generation uses your published text and the sample views. It does not film the dashboard or your desktop.

## Other features to explore

- In Design review, add a reference note with a source, a lesson and a direction. Observe how the shortlist changes. Prefer a direction, reject it, then select it under other directions and reset feedback. A new reference can make your earlier decision stale.
- Inspect the SEO checks and claims in the real dashboard. Try saving the unsupported phrase “Guaranteed results” in a draft. Check the alert, remove the phrase and save again. Automatic checks can miss problems and flag ordinary words. Use your own judgement.
- Open Content pages to inspect suggested outlines for other routes. Publishing is connected only to the sample homepage. Business research and online provider changes are disabled in this practice kit. Use a separate project for your real facts and optional AI settings.
- The Deploy screen includes **Copy agent request**. Open a backup copy of your website in Codex or Antigravity. Paste that request and tell the agent where you extracted Pagegrove. Review the initial screenshots, evidence, alternatives and proposed edits before the agent implements them. See the [agent guide](../docs/AGENT-QUICKSTART.md) for more workflows.

## Put a reviewed page online

Local deployment creates a standalone file on your computer. To publish externally, put the downloaded index.html in an otherwise empty folder, open it and check the contents. Use a static website host you control. One option is [Netlify Drop](https://app.netlify.com/drop). Upload only the folder containing index.html. Check the resulting address in a separate browser. For updates, upload the replacement to the existing site. See [Netlify's guide](https://docs.netlify.com/start/new-netlify-experience/whats-changed-in-new-netlify-experience/) for its current upload controls.

Keep the practice folder private. Never upload the dashboard, the entire ZIP, research, backups or agent settings. The sample is for learning. Booking and payments would require a separate implementation.

## Resume, reset or stop

- Stop the server with Ctrl+C in the terminal. Reopen PRACTICE.cmd from the same folder and select Resume practice to continue.
- Your work lives inside `.unslop-practice`. The sample project, mapped website and exported page are in separate subfolders. Keep the folder if you want to resume.
- To start again without losing work, extract the original kit to a new folder. If setup was interrupted, do the same.
- If you run the same kit in multiple browser tabs, refresh the second tab before making edits. If a recording is missing, check your browser's download settings and keep the practice tab in front while recording.
