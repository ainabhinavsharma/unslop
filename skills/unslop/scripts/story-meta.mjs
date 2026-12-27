export function parseStoryMeta(html) {
  // A meta tag is valid HTML whatever order its attributes are in and
  // whichever quotes they use, so read the tag first, then its attributes.
  const meta = (name) => {
    for (const [, attrs] of html.matchAll(/<meta\s+([^>]*)>/gi)) {
      const get = (attr) =>
        new RegExp(`(?:^|\\s)${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")
          .exec(attrs)
          ?.slice(1)
          .find((value) => value !== undefined);
      if (get("name")?.toLowerCase() === name) return get("content");
    }
    return undefined;
  };
  const steps = (meta("unslop-steps") ?? "")
    .split(",")
    .map((step) => step.trim())
    .filter(Boolean);
  if (steps.length === 0) {
    throw new Error('story.html needs <meta name="unslop-steps" content="Spacing, Color, Type"> listing the steps in order');
  }
  const frameRaw = meta("unslop-frame") ?? "0 0 960";
  const frame = frameRaw.split(/\s+/).filter(Boolean);
  const [frameX, frameY, frameWidth] = frame.map(Number);
  if (frame.length !== 3 || frame.some((value) => !Number.isFinite(Number(value))) || frameWidth <= 0) {
    throw new Error(`unslop-frame must be three numbers, like "0 0 960", with a width above 0 — got "${frameRaw}"`);
  }
  return {steps,frameX,frameY,frameWidth};
}
