import { a as scriptsDiffer, c as resolvedDirections, i as resolvedScripts, s as paragraphDirection, t as LETTER_SPACED_OFF_FEATURES } from "../features-EsyCjxeo.mjs";
import { Blob, Buffer, Direction, Face, Feature, Font, GlyphFlag, shape } from "../../harfbuzzjs-1.6.2/index.mjs";
//#region src/shaper-harfbuzz/index.ts
const SHAPER_MANAGED_FEATURES = /* @__PURE__ */ new Set([
	"init",
	"medi",
	"fina",
	"isol",
	"rlig",
	"frac",
	"numr",
	"dnom"
]);
/**
* A line wrapped at whitespace keeps its end as the paragraph shaped it (see
* `lineReshapeSpans`). Covers ASCII whitespace plus the Unicode space block —
* anything browsers also treat as a word separator for line-breaking.
*/
function isShapingWhitespace(code) {
	return code === 32 || code === 9 || code === 10 || code === 13 || code === 12 || code === 11 || code === 160 || code >= 8192 && code <= 8202 || code === 8232 || code === 8233 || code === 8239 || code === 8287 || code === 12288;
}
/**
* How Chrome sets one line `[start, end)` of a wrapped paragraph: it shapes
* the paragraph once, then reshapes only what a break changes. The line's
* head, `[start, headEnd)`, up to the first cluster the paragraph can be
* broken before (harfbuzz's unsafe-to-break flag), is shaped on its own: the
* context before the wrap is gone. So is its tail, `[tailStart, end)`, back
* from the last such cluster, when `reshapeEnd` — a break inside a word;
* Chrome keeps a line ending at a space as the paragraph shaped it. The body
* between keeps the paragraph's glyphs. Caveat's `calt` reaches across
* spaces, so in `Hello World` wrapped before `World` the `Wor` are drawn as
* they are alone and the `ld` as they are after `Hello`. A line with no safe
* cluster is shaped whole (`headEnd === end`).
*
* `clusters` are the paragraph's, ascending by `cl`.
*/
function lineReshapeSpans(clusters, start, end, reshapeEnd) {
	const headEnd = clusters.find((c) => c.cl >= start && c.cl < end && c.safe)?.cl ?? end;
	if (!reshapeEnd || headEnd === end || clusters.some((c) => c.cl === end && c.safe)) return {
		headEnd,
		tailStart: end
	};
	let tailStart = headEnd;
	for (const c of clusters) if (c.cl > headEnd && c.cl < end && c.safe) tailStart = c.cl;
	return tailStart === headEnd ? {
		headEnd: end,
		tailStart: end
	} : {
		headEnd,
		tailStart
	};
}
/** Build a harfbuzz feature string from bundle features, filtering shaper-managed enables. */
function toHbFeatureString(enabled) {
	const parts = [];
	for (const tag of enabled) {
		if (SHAPER_MANAGED_FEATURES.has(tag)) continue;
		parts.push(tag);
	}
	return parts.join(",");
}
/** Parse the filtered feature tags into `Feature[]` for `shape()`. */
function toHbFeatures(enabled) {
	const out = [];
	for (const tag of enabled) {
		if (SHAPER_MANAGED_FEATURES.has(tag)) continue;
		const f = Feature.fromString(tag);
		if (f) out.push(f);
	}
	return out;
}
/**
* A harfbuzz shaper for `bundle`, from its font files' bytes — `fontUrl`'s,
* then each of `extraFontUrls`'s — or fetched from those URLs when omitted.
* Passing the bytes lets Node (whose `fetch` can't read `file:` URLs) shape
* too, as the `tegaki` CLI does.
*/
async function createHarfbuzzShaper(bundle, fonts) {
	const urls = [bundle.fontUrl, ...bundle.extraFontUrls ?? []];
	const subsets = (fonts ?? await Promise.all(urls.map(async (url) => (await fetch(url)).arrayBuffer()))).map((buf) => {
		const blob = new Blob(buf);
		const face = new Face(blob, 0);
		return {
			font: new Font(face),
			face,
			blob,
			codepoints: new Set(face.collectUnicodes())
		};
	});
	const defaultFeatures = toHbFeatures(bundle.features ?? []);
	const spacedFeatures = [...toHbFeatures((bundle.features ?? []).filter((tag) => !LETTER_SPACED_OFF_FEATURES.includes(tag))), ...LETTER_SPACED_OFF_FEATURES.map((tag) => Feature.fromString(`-${tag}`))];
	const outlines = /* @__PURE__ */ new Map();
	let nextRun = 0;
	const shapeRun = (subsetIdx, runText, runStart, features, direction, script, unsafe) => {
		const subset = subsets[subsetIdx];
		const buffer = new Buffer();
		buffer.addText(runText);
		buffer.guessSegmentProperties();
		if (direction) buffer.setDirection(direction === "rtl" ? Direction.RTL : Direction.LTR);
		if (script) buffer.setScript(script);
		shape(subset.font, buffer, features);
		const infos = buffer.getGlyphInfosAndPositions();
		const prefix = subsetIdx === 0 ? "" : `${subsetIdx}:`;
		const run = nextRun++;
		if (unsafe) {
			for (const g of infos) if (g.flags & GlyphFlag.UNSAFE_TO_BREAK) unsafe.add(runStart + g.cluster);
		}
		return infos.map((g) => ({
			g: `${prefix}${g.codepoint}`,
			cl: runStart + g.cluster,
			ax: g.xAdvance ?? 0,
			ay: g.yAdvance ?? 0,
			dx: g.xOffset ?? 0,
			dy: g.yOffset ?? 0,
			run
		}));
	};
	const pickSubset = (cp) => {
		for (let i = 0; i < subsets.length; i++) if (subsets[i].codepoints.has(cp)) return i;
		return -1;
	};
	const shapeSegment = (line, segText, segOffset, features, unsafe) => {
		const out = [];
		let runStart = 0;
		let runSubset = -2;
		let runDirection = null;
		let runScript = null;
		const flush = (endUtf16) => {
			if (endUtf16 === runStart) return;
			const effective = runSubset < 0 ? 0 : runSubset;
			out.push(...shapeRun(effective, segText.slice(runStart, endUtf16), segOffset + runStart, features, runDirection, runScript, unsafe));
		};
		for (let i = 0; i < segText.length;) {
			const cp = segText.codePointAt(i) ?? segText.charCodeAt(i);
			const step = cp > 65535 ? 2 : 1;
			const subset = subsets.length === 1 ? 0 : pickSubset(cp);
			const direction = line.directions[segOffset + i] ?? null;
			const script = line.scripts[segOffset + i] ?? null;
			if (subset !== runSubset || direction !== runDirection || scriptsDiffer(script, runScript)) {
				flush(i);
				runStart = i;
				runSubset = subset;
				runDirection = direction;
				runScript = script;
			}
			i += step;
		}
		flush(segText.length);
		return out;
	};
	return {
		shape(text, options) {
			if (!text) return [];
			nextRun = 0;
			const features = options?.letterSpaced ? spacedFeatures : defaultFeatures;
			const base = options?.direction ?? paragraphDirection(text);
			const line = {
				directions: resolvedDirections(text, base),
				scripts: resolvedScripts(text, options?.scriptBefore ?? null)
			};
			const unsafe = /* @__PURE__ */ new Set();
			const paragraph = shapeSegment(line, text, 0, features, unsafe);
			const breaks = [...new Set(options?.lineBreaks ?? [])].filter((b) => b > 0 && b < text.length).sort((a, b) => a - b);
			if (breaks.length === 0) return paragraph;
			const clusters = [...new Set(paragraph.map((g) => g.cl))].sort((a, b) => a - b).map((cl) => ({
				cl,
				safe: !unsafe.has(cl)
			}));
			const bounds = [
				0,
				...breaks,
				text.length
			];
			const out = [];
			for (let i = 0; i + 1 < bounds.length; i++) {
				const start = bounds[i];
				const end = bounds[i + 1];
				const { headEnd, tailStart } = lineReshapeSpans(clusters, start, end, end < text.length && !isShapingWhitespace(text.charCodeAt(end - 1)));
				if (headEnd > start) out.push(...shapeSegment(line, text.slice(start, headEnd), start, features));
				for (const g of paragraph) if (g.cl >= headEnd && g.cl < tailStart) out.push(g);
				if (tailStart < end) out.push(...shapeSegment(line, text.slice(tailStart, end), tailStart, features));
			}
			return out;
		},
		glyphPath(g) {
			let path = outlines.get(g);
			if (path === void 0) {
				const sep = g.indexOf(":");
				const subset = subsets[sep < 0 ? 0 : Number(g.slice(0, sep))];
				const gid = Number(sep < 0 ? g : g.slice(sep + 1));
				path = subset && Number.isInteger(gid) ? subset.font.glyphToPath(gid) : null;
				outlines.set(g, path);
			}
			return path;
		}
	};
}
/**
* Harfbuzz shaper factory. Pass to `TegakiEngine.registerShaper` once at app
* startup to enable complex shaping (ligatures, contextual alternates,
* Arabic/Indic scripts) for every bundle that declares `glyphDataById`.
*
* ```ts
* import { TegakiEngine } from 'tegaki/core';
* import harfbuzzShaper from 'tegaki/shaper-harfbuzz';
* TegakiEngine.registerShaper(harfbuzzShaper);
* ```
*
* Declines bundles without `glyphDataById` (nothing to resolve shaped glyph
* ids against) and environments without `fetch` (SSR). The renderer's
* char-keyed fallback handles both cases.
*/
const harfbuzzShaper = (bundle) => {
	if (typeof fetch === "undefined") return null;
	if (!bundle.glyphDataById) return null;
	return createHarfbuzzShaper(bundle);
};
//#endregion
export { createHarfbuzzShaper, harfbuzzShaper as default, isShapingWhitespace, lineReshapeSpans, toHbFeatureString };

