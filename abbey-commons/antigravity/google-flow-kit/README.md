# Brother Plumbline — Google Flow Animated Pet Kit

> **Character:** Brother Plumbline (*"Plumb"*), a real-world **barn owl** (*Tyto alba*) abbey carpenter  
> **Goal:** Generate a consistent, cozy, **animated screen companion** (perching, hopping, sweeping sawdust, checking his brass plumbline, sleeping) — grounded in real-world anatomy and classic woodcut/storybook ink charm.  
> **Shelf:** `lab/ai-commons/antigravity/google-flow-kit/`  
> **Steward:** His Grace The Duke of Errol, The Dude of Greenthumb Abbey

---

## Color Palette (Matches Digital Grimoire & Command Center)
| Role | Hex |
|---|---|
| Deep Ink / Outline | `#14120E` |
| Warm Smoked Parchment (cream face / belly) | `#EAE1CE` |
| Honey-Buff / Back Feathers | `#B89364` |
| Slate Gray Flecks | `#59554E` |
| Antique Brass (plumbline & lantern) | `#C69C46` |
| Unbleached Linen Apron | `#D6CBB8` |

---

## Step-by-Step Workflow in Google Flow (Nano Banana)
1. **Generate the Anchor First:** Copy `anchor` from `prompts.json` into Google Flow. Pick your single favorite pose — **this becomes the master reference image for every animation frame.**
2. **Lock Character Consistency:** Upload/pin that anchor image as the **ingredient / reference** in Google Flow for every animation prompt below.
3. **Generate Each Animation Loop (`2–4` seconds, seamless):**
   - `idle_blink` — calm breathing + slow blink on his oak perch
   - `head_tilt` — curious barn-owl head tilt & ear-tuft fluff
   - `plumbline_check` — holds up his tiny brass plumbline on its cord to check if the screen edge is level
   - `hop_walk` — short, bouncy two-step side hop across the taskbar/corner
   - `sweep_sawdust` — sweeps a tiny pile of pine shavings off the ledge with a miniature twig broom
   - `lantern_sleep` — sets down his brass pocket lantern, fluffs up round, tucks one wing, and dozes
4. **Export Specs:**
   - **Aspect:** `1:1` square (`512×512` master, display at `96×96` or `128×128`)
   - **Background:** Solid flat `#00FF00` chroma key or pure `#14120E` dark obsidian so it cuts cleanly into a transparent **WebM / APNG / Sprite Sheet** with zero halo.
   - **Loop:** Smooth in-and-out (`start frame == end frame`).
5. **Drop Approved Files:** Put exports into `Review Room` first before adding to Command Center's corner pet widget.

---

## Ground Rules
- Real-world barn owl anatomy only (no glowing magic, no sci-fi, no extra dimensions).
- Zero text, letters, logos, or watermarks inside generated frames.
- Keep the exact linen apron + brass plumbline cord in every loop so he never morphs between frames.
