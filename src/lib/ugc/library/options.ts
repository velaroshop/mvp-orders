import type { Beat, Category, Library, Option, OptionMeta } from "../types";

// Fixed library of the UGC prompt generator. prompt_en is the exact fragment that goes into the prompt.
// Placeholders: {subj} "the woman from image 1", {she} {her} {herself}, {her_husband} {her_daughter},
// {product} "the product from image 2", {handPhrase} "her right hand".
// The product is only ever SHOWN (held, tilted, brought to the lens): no application is described.

const o = (category: Category, key: string, label_ro: string, prompt_en: string, tags: string[] = [], meta?: OptionMeta, variants?: string[]): Option => ({
  category,
  key,
  label_ro,
  prompt_en,
  tags,
  ...(meta ? { meta } : {}),
  ...(variants ? { variants } : {}),
});

const look = (k: string, l: string, p: string) => o("look", k, l, p);
const L: Option[] = [
  look("phone_raw", "Telefon, filmare brută", "UGC-style phone-camera footage, raw ungraded phone look, natural colors with slight white-balance drift, mild compression, casual slightly off-center framing."),
  look("phone_raw_clean", "Telefon, mai curat", "UGC-style phone-camera footage, natural ungraded colors, everyday framing."),
  look("old_camcorder", "Casetă video veche (hook creativ)", "Home video shot on an old consumer camcorder: warm cast, faint grain, focus occasionally hunting."),
  look("cctv", "Cameră de supraveghere (hook creativ)", "Fixed high-angle security camera view, cold low-bitrate texture, people mid-activity."),
];

const loc = (k: string, l: string, p: string, defaultLight: string, defaultAmbient: string, env: "indoor" | "outdoor" | "car", tags: string[] = []) =>
  o("location", k, l, p, tags, { defaultLight, defaultAmbient, env });
const LOCATIONS: Option[] = [
  loc("kitchen_home", "Bucătărie de casă", "small lived-in home kitchen, table with an oilcloth", "window_beside_table", "kitchen_tone", "indoor", ["kitchen"]),
  loc("summer_kitchen", "Bucătărie de vară", "rural summer kitchen with an old wood stove and an open door to the yard", "open_door_daylight", "yard_tone", "indoor", ["kitchen", "yard"]),
  loc("porch", "Pridvor", "covered porch of a village house", "overcast_daylight", "yard_tone", "outdoor", ["yard"]),
  loc("yard", "Curte", "village yard with a fence and a few hens in the distance", "overcast_daylight", "yard_tone", "outdoor", ["yard"]),
  loc("garden", "Grădină", "vegetable garden behind the house", "soft_sun", "garden_tone", "outdoor", ["garden"]),
  loc("gate", "La poartă", "at the front gate of a village house, a quiet street behind", "soft_sun", "street_tone", "outdoor", ["gate"]),
  loc("well", "La fântână", "next to an old village well in the yard", "overcast_daylight", "yard_tone", "outdoor", ["yard"]),
  loc("living_room", "Sufragerie", "living room with a sofa, a carpet on the wall and a TV cabinet", "window_beside_sofa", "room_tone", "indoor", ["room"]),
  loc("bedroom_morning", "Dormitor dimineața", "bedroom in the morning, unmade bed", "window_morning", "room_tone", "indoor", ["bedroom"]),
  loc("bathroom_mirror", "Baie, la oglindă", "small home bathroom by the sink mirror", "bathroom_ceiling", "bathroom_tone", "indoor", ["bathroom"]),
  loc("car_parked", "Mașină parcată", "inside a parked car on a quiet street", "windshield_daylight", "car_tone", "car", ["car"]),
  loc("market", "Piața din sat", "small open-air village market", "overcast_daylight", "market_tone", "outdoor", ["market"]),
  loc("village_shop", "Magazinul din sat", "in front of a small village shop", "soft_sun", "street_tone", "outdoor", ["shop"]),
  loc("block_bench", "Banca din fața blocului", "bench in front of an apartment block", "soft_sun", "street_tone", "outdoor", ["bench"]),
  loc("bus_stop", "Stația de autobuz", "rural bus stop", "overcast_daylight", "street_tone", "outdoor", ["bus"]),
  loc("post_office_queue", "Coada la poștă", "queue inside a small post office", "fluorescent_office", "indoor_crowd_tone", "indoor", ["post"]),
  loc("church_yard", "Curtea bisericii", "churchyard after the service", "soft_sun", "churchyard_tone", "outdoor", ["church"]),
  loc("balcony", "Balcon", "enclosed apartment balcony with plants", "window_daylight", "street_far_tone", "indoor", ["balcony"]),
];

const light = (k: string, l: string, p: string) => o("light", k, l, p);
const LIGHTS: Option[] = [
  light("window_beside_table", "Fereastră lângă masă", "soft daylight from the window beside the table, consistent throughout"),
  light("window_beside_sofa", "Fereastră lângă canapea", "soft daylight from the window beside the sofa, consistent throughout"),
  light("window_daylight", "Lumină de fereastră", "soft daylight from the window, consistent throughout"),
  light("window_morning", "Lumină de dimineață pe fereastră", "soft morning light from the window, consistent throughout"),
  light("windshield_daylight", "Lumină prin parbriz", "daylight through the windshield, the same light throughout"),
  light("overcast_daylight", "Zi înnorată", "soft overcast daylight, consistent throughout"),
  light("soft_sun", "Soare blând", "soft natural sunlight, consistent throughout"),
  light("open_door_daylight", "Lumină prin ușa deschisă", "daylight coming through the open door, consistent throughout"),
  light("bathroom_ceiling", "Becul din baie", "plain ceiling light of the bathroom, slightly flat, consistent throughout"),
  light("fluorescent_office", "Neon de birou", "flat fluorescent ceiling light, consistent throughout"),
  light("evening_lamp", "Lampă seara", "warm light of a lamp in the room, consistent throughout"),
];

const amb = (k: string, l: string, p: string) => o("ambient", k, l, p);
const AMBIENTS: Option[] = [
  amb("kitchen_tone", "Bucătărie", "faint kitchen room tone, a fridge hum"),
  amb("yard_tone", "Curte", "yard sounds: a few hens, a distant dog, light wind"),
  amb("garden_tone", "Grădină", "garden sounds: birds, light wind in the leaves"),
  amb("car_tone", "Mașină", "inside-car room tone, muffled street sounds"),
  amb("room_tone", "Cameră", "quiet home room tone"),
  amb("street_tone", "Stradă", "quiet street sounds, a distant car"),
  amb("street_far_tone", "Stradă, departe", "faint street sounds from below"),
  amb("market_tone", "Piață", "soft market chatter and distant voices"),
  amb("bathroom_tone", "Baie", "small tiled-room echo, faint dripping"),
  amb("churchyard_tone", "Curtea bisericii", "church-yard quiet, distant bells, light wind"),
  amb("indoor_crowd_tone", "Coadă, interior", "indoor queue murmur, shuffling feet"),
];

const film = (k: string, l: string, p: string, meta: OptionMeta, tags: string[] = []) => o("filming", k, l, p, tags, meta);
const FILMING: Option[] = [
  film("companion_husband", "O filmează soțul", "{her_husband} films {subj} with a phone from about 1.2 m away, framing {her} from the waist up with the room visible around {her}, from a slight side angle, small natural handheld reframes that correct a beat late. {She} does not hold the phone; it is held only by {her_husband} and never appears in the picture.", { seniorOk: true, negativeAdds: ["posing", "selfie framing", "phone in her hand"] }),
  film("companion_daughter", "O filmează fiica", "{her_daughter} stands about 1.2 m in front of {subj} and films {her} with a phone, waist-up framing with the room visible around {her}, from a slight side angle, natural handheld reframes. {She} does not hold the phone; it is held only by {her_daughter} and never appears in the picture.", { seniorOk: true, negativeAdds: ["posing", "selfie framing", "phone in her hand"] }),
  film("companion_car_driver", "Filmată de pe scaunul șoferului", "{her_husband} sits in the driver's seat of the parked car and films {subj} in the passenger seat with a phone, face and shoulders, slight side angle, small handheld reframes. {She} does not hold the phone; it is held only by {her_husband} and never appears in the picture.", { seniorOk: true, negativeAdds: ["posing", "moving car", "steering wheel in her hands", "selfie framing", "phone in her hand"] }, ["car"]),
  film("propped_table", "Telefon sprijinit pe masă", "The camera is a fixed vertical phone view from the table, static with small vibrations when the table is touched, slightly low and tilted up. All movement comes from {her} body.", { seniorOk: true, staticMount: true, negativeAdds: ["operator's hands", "visible recording phone"] }),
  film("selfie_close", "Selfie de aproape", "{subj} films {herself} with the front camera held about 30 to 40 centimeters from {her} face, the filming arm out of frame and never visible, three-quarter angle slightly from below, horizon tilted a few degrees, wide front lens with slight edge distortion.", { seniorOk: false, needsHands: 1, negativeAdds: ["outstretched arm", "visible arm", "selfie stick", "straight-on framing"] }),
  film("hands_pov", "Prim-plan pe mâini", "A person standing close films {her} hands at chest height, close framing, small natural handheld reframes.", { seniorOk: true }),
  film("mirror_pov", "Prin oglindă", "The camera is a fixed phone view framing {subj} in the bathroom mirror, static.", { seniorOk: true, staticMount: true, negativeAdds: ["visible recording phone"] }),
];

const cam = (k: string, l: string, p: string, meta?: OptionMeta, tags: string[] = []) => o("cameraMove", k, l, p, tags, meta);
const CAMERA_MOVES: Option[] = [
  cam("crash_push_in", "Apropiere rapidă", "the camera pushes in fast on {her} face"),
  cam("slow_push_in", "Apropiere lentă", "slow push-in with a subtle handheld feel", { beats: ["pain", "cta"] }),
  cam("pull_back_reveal", "Se retrage și arată scena", "the camera pulls back slowly, revealing the room", { beats: ["cta"] }),
  cam("half_orbit_product", "Se rotește în jurul produsului", "the camera moves in a slow half circle around {product}, light sweeping across it", { needsProduct: true }),
  cam("arc_parallax", "Arc, fundalul alunecă", "the camera arcs slowly around {her}, the background sliding behind"),
  cam("lateral_track", "Travelling lateral", "the camera tracks slowly sideways, keeping {her} in frame"),
  cam("follow", "Urmărește persoana", "the camera follows {her} at a steady distance with small handheld bounces"),
  cam("whip_pan", "Rotire bruscă spre subiect", "a quick whip pan lands on {her} face"),
  cam("top_down", "De sus, spre masă (doar cu produsul pe masă)", "the camera looks down at the table from above", { needsProduct: true, forbiddenWith: ["companion_husband", "companion_daughter", "companion_car_driver", "selfie_close", "mirror_pov"] }),
  cam("macro_glide", "Macro pe produs", "the camera glides in close over the surface of {product}", { needsProduct: true }),
  cam("breathing_sway", "Doar respirația celui care filmează", "the camera only moves with the filmer's breathing", { beats: ["hook", "pain", "demo", "cta"] }),
  cam("static_propped", "Fixă (doar telefon sprijinit / oglindă)", "the camera stays fixed on the propped phone, with small vibrations", { staticOnly: true }),
];

const act = (k: string, l: string, p: string, phase: "open" | "mid" | "close", tags: string[] = [], extra: OptionMeta = {}) =>
  o("action", k, l, p, tags, { actions: 1, phase, ...extra });
const ACTIONS: Option[] = [
  // opening (first half second)
  act("turn_from_window", "Se întoarce de la geam spre cameră", "{she} is looking out of the window, then turns slowly toward the lens", "open", ["hook_k5", "hook_k10", "embarrassed"], { beats: ["hook"] }),
  act("lean_in_fast", "Se apleacă brusc spre cameră", "{she} leans in fast toward the lens so {her} face nearly fills the frame", "open", ["hook_k1", "hook_k4", "annoyed", "confident"], { beats: ["hook"] }),
  act("walk_into_frame", "Intră în cadru din lateral", "{she} walks into the frame from the side and stops, weight settling", "open", ["hook_k7"], { beats: ["hook", "cta"] }),
  act("look_down_then_up", "Se uită în jos, apoi în cameră", "{she} looks down for a moment, then lifts {her} eyes to the lens", "open", ["hook_k5", "hook_k10", "embarrassed", "hook_k9"], { beats: ["hook", "pain"] }),
  act("glance_around_first", "Se uită în jur înainte să vorbească", "{she} glances over {her} shoulder, then turns to the lens", "open", ["hook_k2", "hook_k3"], { beats: ["hook"] }),
  act("mid_sentence_start", "Începe deja să vorbească", "{she} is already talking as the clip starts, caught mid-thought", "open", ["hook_k4", "hook_k6", "hook_k8"], { beats: ["hook", "pain"] }),
  act("sit_down_settle", "Se așază și se aranjează", "{she} sits down and settles into {her} seat, then looks at the lens", "open", [], { beats: ["pain", "cta"] }),
  // middle
  act("sit_back", "Se lasă pe spate", "{she} sits back into {her} seat", "mid", ["troubled"], { beats: ["pain"] }),
  act("hand_on_chest", "Duce mâna la piept", "{she} touches {her} chest with {her} free hand on the key word", "mid", ["troubled", "confident"], { needsHands: 1, beats: ["pain", "cta"] }),
  act("head_shake", "Dă din cap a neîncredere", "{she} shakes {her} head slightly in disbelief", "mid", ["troubled", "annoyed"], { beats: ["pain"] }),
  act("shrug", "Ridică din umeri", "{she} gives a small shrug", "mid", ["annoyed"], { beats: ["pain"] }),
  act("look_away_back", "Se uită în altă parte și revine", "{she} glances away mid-sentence and comes back to the lens", "mid", ["embarrassed", "troubled"], { beats: ["pain"] }),
  act("half_smile", "Zâmbește pe jumătate", "a half-smile at {her} own words", "mid", ["relieved", "content"], { beats: ["demo", "cta"] }),
  act("lower_voice_lean", "Coboară vocea și se apleacă", "{she} lowers {her} voice and leans toward the lens", "mid", ["hook_k2", "hook_k3", "hook_k10"], { beats: ["hook", "pain"] }),
  act("turn_in_place", "Se rotește încet pe loc", "{she} turns slowly in place so the background slides behind {her}", "mid", [], { beats: ["demo"] }),
  act("pick_up_cup", "Ia cana de pe masă", "{she} picks up the cup from the table and takes a small sip", "mid", ["kitchen"], { needsHands: 1, beats: ["pain"] }),
  act("distracted_offscreen", "O distrage ceva din afara cadrului", "something off-screen catches {her} attention for a moment", "mid", [], { beats: ["pain"] }),
  act("point_to_self", "Arată spre ea", "{she} points a finger at {herself} briefly", "mid", ["hook_k9"], { needsHands: 1, beats: ["pain"] }),
  act("count_on_fingers", "Numără pe degete", "{she} counts on {her} fingers while talking", "mid", ["hook_k6"], { needsHands: 1, beats: ["demo"] }),
  act("open_palm", "Deschide palma în timp ce explică", "{she} opens {her} free hand palm up as {she} explains", "mid", ["explain"], { needsHands: 1, beats: ["demo"] }),
  act("press_palm_down", "Apasă aerul cu palma", "{she} presses one palm gently downward in the air to settle the point", "mid", ["confident", "hook_k4"], { needsHands: 1, beats: ["demo", "cta"] }),
  act("lean_forward_nod", "Se apleacă puțin și dă din cap", "{she} leans slightly forward and nods once", "mid", ["confident"], { beats: ["demo", "cta"] }),
  act("rub_hands", "Își freacă mâinile", "{she} rubs {her} hands together slowly, thinking", "mid", ["curious"], { needsHands: 2, beats: ["pain"] }),
  act("wipe_hands_apron", "Își șterge mâinile pe șorț", "{she} wipes {her} hands on {her} apron", "mid", ["kitchen"], { needsHands: 2, beats: ["pain", "demo"] }),
  act("adjust_headscarf", "Își aranjează baticul", "{she} adjusts {her} headscarf with one hand", "mid", [], { needsHands: 1 }),
  act("nod_slowly", "Dă încet din cap", "{she} nods slowly, taking a breath", "mid", ["confident", "relieved"], { beats: ["demo", "cta"] }),
  act("sigh_exhale", "Respiră adânc", "{she} lets out a slow breath through {her} nose", "mid", ["troubled", "relieved"], { beats: ["pain"] }),
  act("stand_up", "Se ridică de pe scaun", "{she} starts to stand up from the chair", "mid", [], { beats: ["cta"] }),
  // product shown, never applied
  act("show_product_lens", "Aduce produsul spre cameră", "{she} brings {product} briefly toward the lens, tilted, then lowers it", "mid", ["product_mention"], { needsProduct: true, beats: ["demo", "cta"] }),
  act("hold_product_by_face", "Ține produsul lângă față", "{she} holds {product} steady next to {her} face, tilted toward the lens", "mid", ["product_mention"], { needsProduct: true, beats: ["demo", "cta"] }),
  act("point_at_product", "Arată spre produs", "{she} points to {product} with {her} free hand", "mid", ["product_mention"], { needsProduct: true, needsHands: 1, beats: ["demo", "cta"] }),
  act("look_at_product_then_lens", "Se uită la produs, apoi în cameră", "{she} looks down at {product}, then back to the lens", "mid", ["product_mention"], { needsProduct: true, beats: ["demo", "cta"] }),
  act("product_to_lap", "Lasă produsul în poală", "{she} lowers {product} into {her} lap", "mid", ["product_mention"], { needsProduct: true, beats: ["demo", "cta"] }),
  // closing
  act("still_breathing", "Stă, doar respirație", "{she} stays in place, small breathing movements, never completely still", "close", [], { beats: ["hook", "pain", "demo", "cta"] }),
  act("settle_back_exhale", "Se lasă pe spate și expiră", "{she} eases back and exhales, shoulders dropping", "close", ["relieved", "troubled"], { beats: ["pain"] }),
  act("glance_window_back", "Se uită spre geam și revine", "{she} glances toward the window and back", "close", [], { beats: ["pain", "demo"] }),
  act("reach_toward_lens", "Întinde mâna spre cameră", "{she} reaches toward the lens as if to stop the recording", "close", ["cta"], { needsHands: 1, beats: ["cta"] }),
];

const ges = (k: string, l: string, p: string, tags: string[] = [], meta: OptionMeta = {}) => o("gesture", k, l, p, tags, { actions: 1, ...meta });
const GESTURES: Option[] = [
  ges("glance_aside", "Se uită într-o parte în mijlocul frazei", "{she} glances off to the side mid-sentence", ["embarrassed"]),
  ges("lean_back_briefly", "Se lasă puțin pe spate", "{she} leans back briefly, then settles forward again", ["troubled"]),
  ges("small_shrug", "Ridică ușor din umeri", "{she} gives a small shrug", ["annoyed"]),
  ges("switch_hand", "Mută produsul în cealaltă mână", "{she} switches {product} to the other hand", ["product_mention"], { needsProduct: true }),
  ges("distracted_offscreen_g", "O distrage ceva din afara cadrului", "{she} gets briefly distracted by something off-screen"),
  ges("half_smile_own_words", "Zâmbește la propriile cuvinte", "{she} breaks into a half-smile at {her} own words", ["relieved", "content"]),
  ges("product_to_lens_g", "Aduce produsul aproape de cameră", "{she} brings {product} close to the lens, then pulls it back", ["product_mention", "cta"], { needsProduct: true }),
  ges("tap_product", "Bate ușor în produs cu un deget", "{she} taps {product} lightly with one finger while talking", ["product_mention"], { needsProduct: true, needsHands: 1 }),
  ges("shake_head_g", "Dă din cap a neîncredere", "{she} shakes {her} head slightly in disbelief", ["troubled", "annoyed"]),
  ges("hand_to_chest_g", "Își pune mâna la piept la cuvântul cheie", "{she} touches {her} chest with the free hand on the key word", ["troubled", "confident"], { needsHands: 1 }),
  ges("voice_lower_lean", "Coboară vocea și se apleacă", "{she} lowers {her} voice and leans toward the camera", ["hook_k2", "hook_k3", "hook_k10"]),
  ges("turn_slowly", "Se rotește încet pe loc", "{she} turns slowly in place so the background slides behind {her}"),
];

const emo = (k: string, l: string, variants: string[], tags: string[], beats: Beat[]) => o("emotion", k, l, variants[0], tags, { beats }, variants);
const EMOTIONS: Option[] = [
  emo("eager", "Nerăbdătoare", ["{her} eyes light up first, the body leaning in slightly without meaning to", "{her} breath quickens a touch, the smile catching up slowly"], ["eager"], ["cta"]),
  emo("troubled", "Necăjită", ["{her} brow tightens first, gaze drifting away as the shoulders sink a little", "{her} lips press together for half a second, a barely audible sigh through the nose"], ["troubled", "hook_k9", "hook_k6"], ["pain"]),
  emo("embarrassed", "Jenată", ["{her} gaze drops for a moment before {she} finds the lens again, a small nervous breath"], ["embarrassed", "hook_k5", "hook_k10", "hook_k3"], ["hook", "pain"]),
  emo("curious", "Curioasă", ["{her} head tilts slightly, the eyes moving in to inspect before the body follows", "an eyebrow lifts a touch as {her} hands slow down"], ["curious", "hook_k2"], ["hook", "demo"]),
  emo("focused", "Concentrată", ["{her} eyes lock on the lens, breathing slowed, shoulders settled", "{her} gaze stays steady with an occasional small nod"], ["focused", "explain"], ["demo"]),
  emo("relieved", "Ușurată", ["{her} shoulders release first, then a slow breath out"], ["relieved", "hook_k7"], ["demo"]),
  emo("content", "Mulțumită", ["the corners of {her} eyes soften first, the smile arriving slowly after", "{her} shoulders release as {she} eases back a little"], ["content", "hook_k7"], ["demo", "cta"]),
  emo("confident", "Sigură pe ea", ["{her} chin tucks slightly, gaze settling steadily on the camera, unhurried", "{her} shoulders open and square, one palm pressing gently downward"], ["confident", "hook_k4", "hook_k1"], ["demo", "cta"]),
  emo("annoyed", "Enervată (pe problemă)", ["a short exhale through the nose, the jaw setting for a moment before {she} speaks"], ["annoyed", "hook_k1", "hook_k8"], ["hook", "pain"]),
];

const bg = (k: string, l: string, p: string, tags: string[] = []) => o("background", k, l, p, tags);
const BACKGROUNDS: Option[] = [
  bg("curtains_sway", "Perdelele se mișcă", "the curtains sway slightly in the background", ["env:indoor"]),
  bg("person_passes_blur", "Un om trece neclar prin fundal", "a person walks past in the background without pulling focus", ["env:indoor", "env:outdoor", "env:car"]),
  bg("lamp_breathes", "Lumina lămpii pâlpâie ușor", "the light of a lamp in the background flickers faintly", ["env:indoor"]),
  bg("tea_steam", "Abur de la o cană", "steam rises from a cup on the table behind", ["env:indoor", "kitchen"]),
  bg("clouds_light", "Lumina se schimbă ușor", "the daylight shifts softly as clouds pass", ["env:outdoor", "env:car", "env:indoor"]),
  bg("plant_trembles", "O plantă se mișcă", "a plant in the background trembles slightly", ["env:indoor", "balcony"]),
  bg("pot_simmers", "O oală fierbe pe aragaz", "a pot simmers quietly on the stove behind", ["env:indoor", "kitchen"]),
  bg("cat_crosses", "O pisică trece prin fundal", "a cat crosses the background and disappears", ["env:indoor", "env:outdoor"]),
  bg("laundry_wind", "Rufele se mișcă în vânt", "laundry on a line moves in the wind behind", ["env:outdoor", "yard", "garden"]),
  bg("tv_flicker_next_room", "Televizorul pâlpâie în camera alăturată", "a TV flickers in the next room, out of focus", ["env:indoor", "room"]),
  bg("hens_in_yard", "Găini prin curte", "a few hens peck around in the far background, out of focus", ["env:outdoor", "yard"]),
  bg("dog_lifts_head", "Un câine ridică capul", "a dog in the background lifts its head and settles again", ["env:outdoor", "env:indoor", "yard"]),
  bg("car_passes_outside", "O mașină trece pe afară", "a car passes slowly outside, out of focus", ["env:outdoor", "env:car", "gate"]),
  bg("branches_sway", "Crengile se mișcă", "tree branches sway gently in the background", ["env:outdoor", "garden"]),
  bg("neighbour_passes_fence", "Un vecin trece pe lângă gard", "a neighbour walks past the fence in the far background", ["env:outdoor", "yard", "gate"]),
  bg("rain_on_window", "Ploaie pe geam", "rain runs down the window behind", ["env:indoor", "env:car"]),
  bg("none", "Fără element în fundal", ""),
];

const who = (k: string, l: string, p: string, noun: string) => o("secondaryWho", k, l, p, [], { noun });
const SECONDARY_WHO: Option[] = [
  who("husband", "Soțul", "{her_husband}", "husband"),
  who("daughter", "Fiica", "{her_daughter}", "daughter"),
  who("granddaughter", "Nepoata (copil)", "a young granddaughter around ten years old", "granddaughter"),
  who("grandson", "Nepotul (copil)", "a young grandson around eight years old", "grandson"),
  who("neighbour_woman", "Vecina", "an older neighbour woman in a cardigan and headscarf", "neighbour"),
  who("neighbour_man", "Vecinul", "an older neighbour man in a flat cap", "neighbour"),
  who("passer_by", "Un trecător", "a passer-by in everyday clothes", "passer-by"),
  who("postman", "Poștașul / curierul", "a courier in a work vest", "courier"),
  who("friend_woman", "O prietenă", "a friend of the same age in a casual cardigan", "friend"),
];

const pos = (k: string, l: string, p: string) => o("secondaryPosition", k, l, p);
const SECONDARY_POSITION: Option[] = [
  pos("background_blur", "În fundal, neclar", "in the blurred background"),
  pos("enters_left", "Intră din stânga", "entering from the left edge of the frame"),
  pos("enters_right", "Intră din dreapta", "entering from the right edge of the frame"),
  pos("beside_her", "Lângă ea", "standing beside {her}"),
  pos("behind_camera", "În spatele camerei", "just behind the camera, never in frame"),
  pos("at_table", "La masă", "sitting at the table"),
  pos("outside_window", "Afară, prin geam", "outside, seen through the window"),
  pos("at_fence", "La gard", "at the fence in the background"),
];

const sact = (k: string, l: string, p: string, meta?: OptionMeta) => o("secondaryAction", k, l, p, [], meta);
const SECONDARY_ACTION: Option[] = [
  sact("walks_through", "Trece prin cadru, fără să atragă atenția", "walks through the frame without drawing attention"),
  sact("stops_and_looks", "Se oprește și se uită", "stops and looks toward {subj}"),
  sact("hands_her_something", "Îi întinde ceva (îi ocupă o mână)", "hands {subj} a small plain item", { occupiesHand: true }),
  sact("laughs_offscreen", "Râde din afara cadrului", "laughs from off-screen"),
  sact("nods", "Dă din cap", "nods along"),
  sact("sits_and_listens", "Stă și ascultă", "sits and listens"),
  sact("leaves_frame", "Iese din cadru", "leaves the frame"),
];

const sfx = (k: string, l: string, p: string) => o("sfx", k, l, p);
const SFX: Option[] = [
  sfx("cup_set_down", "Cană pusă pe masă", "a cup set down on the table"),
  sfx("chair_creak", "Scaun care scârțâie", "a chair creaks"),
  sfx("door_creak", "Ușă care scârțâie", "a door creaks"),
  sfx("car_passing", "Mașină care trece", "a car passes"),
  sfx("hens_cluck", "Cotcodăcit", "hens cluck"),
  sfx("dog_bark_far", "Câine care latră departe", "a dog barks far away"),
  sfx("spoon_in_cup", "Lingură în cană", "a spoon clinks in a cup"),
  sfx("footsteps_soft", "Pași liniștiți", "soft footsteps"),
];

const tone = (k: string, l: string, p: string, tags: string[] = []) => o("voiceTone", k, l, p, tags);
const VOICE_TONES: Option[] = [
  tone("low_embarrassed", "Încet, jenat", "low, a little embarrassed, unhurried", ["embarrassed", "hook_k5", "hook_k10"]),
  tone("firm_hurt", "Ferm, puțin rănit", "firm, a little hurt, steady", ["hook_k4", "hook_k9", "troubled"]),
  tone("calm_matter_of_fact", "Calm, de la sine înțeles", "calm, matter-of-fact, even", ["explain", "focused"]),
  tone("warm_confident", "Cald, sigur pe el", "warm, confident, unhurried", ["confident", "content", "relieved", "eager"]),
  tone("fed_up", "Sătul, obosit", "tired, a little fed up, clipped", ["annoyed", "hook_k1", "hook_k8"]),
  tone("half_amused", "Pe jumătate amuzat", "half-amused, light", ["hook_k7"]),
  tone("conspiratorial_low", "Șoptit, confidențial", "low and confiding, as if sharing a secret", ["hook_k2", "hook_k3"]),
];

const voice = (k: string, l: string, p: string) => o("voice", k, l, p);
const VOICES: Option[] = [
  voice("senior_woman_warm", "Femeie în vârstă, caldă", "warm, slightly husky voice of a woman in her late fifties, natural Romanian, normal speaking volume"),
  voice("senior_woman_rural", "Femeie de la sat", "slightly rough voice of a rural woman in her sixties, natural Romanian, normal speaking volume"),
  voice("middle_woman", "Femeie de vârstă mijlocie", "clear voice of a woman in her forties, natural Romanian, normal speaking volume"),
  voice("senior_man_warm", "Bărbat în vârstă, cald", "warm, slightly gravelly voice of a man in his late fifties, natural Romanian, normal speaking volume"),
  voice("middle_man", "Bărbat de vârstă mijlocie", "clear voice of a man in his forties, natural Romanian, normal speaking volume"),
];

const place = (k: string, l: string, p: string, meta?: OptionMeta) => o("productPlacement", k, l, p, [], meta);
const PLACEMENTS: Option[] = [
  place("in_hand_tilted", "În mână, ușor înclinat", "holds {product} in {handPhrase}, tilted, fingers partly covering the front", { inHand: true }),
  place("on_table", "Pe masă", "has {product} on the table in front of {her}"),
  place("in_lap", "În poală", "has {product} resting in {her} lap"),
  place("in_pocket_hidden", "În buzunar, nu se vede", "keeps {product} out of sight in {her} pocket"),
  place("on_dashboard", "Pe bord", "has {product} lying on the dashboard"),
  place("offscreen", "În afara cadrului", "has {product} just out of frame"),
];

const end = (k: string, l: string, p: string, meta?: OptionMeta) => o("ending", k, l, p, [], meta);
const ENDINGS: Option[] = [
  end("look_out_window", "Se uită pe geam", "{she} looks out of the window as the take ends, never completely still"),
  end("lean_back", "Se lasă pe spate", "{she} leans back as the take ends, never completely still"),
  end("glance_offscreen", "Se uită la cineva din afara cadrului", "{she} glances at someone off-screen as the take ends, never completely still"),
  end("starts_to_get_up", "Începe să se ridice", "{she} starts to get up as the take ends, never completely still"),
  end("lowers_product_out_of_frame", "Coboară produsul din cadru", "{she} lowers {product} out of frame as the take ends, never completely still", { needsProduct: true }),
  end("small_nod", "Dă scurt din cap", "{she} gives a small nod as the take ends, never completely still"),
  end("keeps_talking_cut", "Se taie în mijlocul mișcării", "the take is cut mid-motion while {she} is still talking, never completely still"),
];

export const OPTIONS: Library = {
  look: L,
  location: LOCATIONS,
  light: LIGHTS,
  ambient: AMBIENTS,
  filming: FILMING,
  cameraMove: CAMERA_MOVES,
  action: ACTIONS,
  gesture: GESTURES,
  emotion: EMOTIONS,
  background: BACKGROUNDS,
  secondaryWho: SECONDARY_WHO,
  secondaryPosition: SECONDARY_POSITION,
  secondaryAction: SECONDARY_ACTION,
  sfx: SFX,
  voiceTone: VOICE_TONES,
  voice: VOICES,
  productPlacement: PLACEMENTS,
  ending: ENDINGS,
};
