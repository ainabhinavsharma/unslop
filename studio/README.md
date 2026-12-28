# Pagegrove Studio for business owners

Start by extracting the [repository ZIP](https://github.com/ainabhinavsharma/unslop/archive/refs/heads/main.zip). Open **index.html** in Chrome or Edge. If you received the single-file edition, open **Pagegrove_Studio.html** instead. No installation, account or AI key is required to build a site.

## 1. Describe your business

Select **Create a website**. Enter your name and describe the service the way you would to a customer. For example, “Pottery lessons for beginners in Delhi. Make a cup in a two-hour class. We supply the clay and tools.” Include a service area if useful.

Add one service per line. Use a vertical bar before a price or detail, such as “First lesson | ₹800”. Choose the email, phone number, WhatsApp number or complete HTTPS booking link you want customers to use. Include the country code for calls and WhatsApp. Everything you enter for the page will be public when you publish.

Studio uses rules to arrange the facts you provide. It can turn a short first sentence into a headline. Check the wording after generation. If you prefer to explore first, select **Explore this example**. The example has no real contact details.

### Starting with an existing website

Choose **Improve a website**. Paste text with the business name on the first line, paste HTML, or select a saved HTML page under 5 MB. Studio extracts common text such as a heading, description, sections and contact details when available. Review the results before using them. The original page stays untouched.

To read a public page directly, use the full project with [Node.js 22 or newer](https://nodejs.org/). On Windows, open **START-HERE.cmd**. On macOS or Linux, run `node studio/start.mjs --open` from the extracted folder. Leave the window open. The launcher serves only the Studio files on your own computer and can suggest an initial layout using Pagegrove’s design engine. Only import pages you have permission to use. Enter a public page address without a query string. This contacts the site for a one-page crawl and reads its title, heading and description or excerpt. For sites that require login, block access or load text later, paste the text instead.

Studio creates a separate one-page draft. It does not copy the original design, code, analytics, store, forms, accounts or booking system. Link to an existing service with the booking button. Keep a working site online until you have verified its replacement.

## 2. Compare and edit

- **Story** pairs your introduction with a picture. **Service guide** brings the first section forward. **Showcase** leads with a large headline and a wide picture.
- Select **Preview** to inspect a design and **Use design** to edit. Change layouts at any time under **Designs**.
- Click the headline, image or button in the preview to find its controls. Add your own photo, describe it, choose colours and change the type. Select the language of the words you wrote for screen readers. This setting does not translate the text.
- Use **Add a section** for a paragraph, list or expandable question. Move sections up or down and use **Undo** or **Redo** during the session.
- Use **Phone** and **Preview** to try the page. Review any prices, claims and contact information.

## 3. Check and publish

**Check site** renders the page at phone and desktop widths. It checks for missing content, broken images, horizontal overflow, internal navigation targets, expandable answers and contact link formatting. **Fix** takes you to the relevant editor. Wording suggestions are optional. Use **Try the page** to confirm the contact button opens the right destination. Send a test enquiry and check it arrives. A browser check cannot certify delivery, external services, accessibility or factual accuracy.

1. Select **Continue to publish**, confirm the review and select **Save website folder** if offered. Choose a location and allow Studio to create a new folder. Alternatively, download **index.html** into an empty folder. Open the saved page and try it locally. If the browser adds a number to the name, rename it to **index.html** in an empty folder.
2. Make a separate **editable backup**. Keep this private. Upload only the website file or its enclosing folder. Never publish your backup or the Studio application.
3. Use your static website host, or sign in to [Netlify Drop](https://app.netlify.com/drop) and drag the folder into the upload area. Check account options and costs with your host. See [Netlify’s deployment guide](https://docs.netlify.com/start/new-netlify-experience/whats-changed-in-new-netlify-experience/).
4. Open the public address your host gives you, ideally on another phone. Check links, photos, prices and the contact button. Save the address in Studio for easy access. Saving an address only creates a shortcut.

## 4. Make changes later

Open Studio the same way in the same browser and choose **Continue**. Projects save in that browser on this device. Switching between the single file, the local launcher and different browser profiles can show different projects. Clearing site data or closing a private window can remove drafts. Use **Versions → Download editable backup** regularly. **Open backup** creates a separate copy from a saved .pagegrove.json project. Older Studio backups still open.

Studio keeps the last ten exports for each project. Use **Versions → Compare** to view an earlier export beside your draft. Restore a version, check it and upload it to the same site at your host when ready. Restoring only changes the local draft. To update a public site, use its existing deployment page and keep a copy of the working site before replacing anything.

## For maintainers

Run `node studio/portable.mjs Pagegrove_Studio.html` to package the offline edition. Run `node --test test/studio.test.mjs` for renderer and local server checks. Set `UNSLOP_BROWSER_TEST=1` with Playwright and Chromium installed for the full browser workflow. The separate guided practice project remains available through **PRACTICE.cmd** or `node tutorial/start.mjs --open`.
