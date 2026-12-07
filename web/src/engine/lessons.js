// The built-in lesson library, each lesson with its hand-tuned scenes (PLANS below), from the original single-file app.
export const LESSONS = [
  // ---------------- Science ----------------
  { id: "water-cycle", subject: "Science", grade: "Grades 2–5", title: "The water cycle", text:
    "Today we're talking about the water cycle. The sun heats the ocean, turning liquid water into vapor. That vapor rises and cools to form a cloud. Eventually the cloud releases rain, which falls back into rivers and the ocean. The whole cycle repeats, powered by the sun's energy and the pull of gravity." },
  { id: "photosynthesis", subject: "Science", grade: "Grades 3–6", title: "Photosynthesis", text:
    "Plants make their own food through photosynthesis. A leaf collects sunlight like a tiny solar panel. Roots pull water up from the soil. The leaf takes in carbon dioxide from the air. Using the sun's energy, the leaf turns water and carbon dioxide into sugar. As a bonus, the plant releases oxygen for us to breathe." },
  { id: "food-chain", subject: "Science", grade: "Grades 2–5", title: "Food chains", text:
    "Every food chain starts with the sun. Grass uses sunlight to grow. A rabbit eats the grass. Then a fox hunts the rabbit. When the fox dies, mushrooms and other decomposers break it down. The nutrients go back into the soil, and new grass grows again." },
  { id: "butterfly", subject: "Science", grade: "Grades K–3", title: "Life cycle of a butterfly", text:
    "A butterfly starts life as a tiny egg on a leaf. The egg hatches into a hungry caterpillar. The caterpillar eats leaves and grows bigger every day. Then it wraps itself in a chrysalis. Inside the chrysalis, the caterpillar transforms into a butterfly. The butterfly lays new eggs, and the cycle repeats." },
  { id: "matter", subject: "Science", grade: "Grades 3–6", title: "States of matter", text:
    "Matter comes in three states: solid, liquid, and gas. Ice is a solid, and its molecules hold tightly together. When heat melts the ice, it becomes liquid water. If we keep heating the water, it evaporates into steam. Cooling the steam turns it back into water." },
  { id: "cells", subject: "Science", grade: "Grades 5–8", title: "Cell biology", text:
    "Every living thing is built from tiny cells. Inside each cell, DNA carries the instructions for life. A cell uses energy from food to grow, repair itself, and even fight off a virus. Plants and animals both depend on healthy cells to survive." },
  { id: "solar-system", subject: "Science", grade: "Grades 3–6", title: "The solar system", text:
    "Our solar system has one star at its center: the sun. Gravity from the sun pulls every planet into its orbit. Earth orbits the sun once a year. The moon's gravity pulls on our ocean to make tides. A comet is a ball of ice and rock that swings around the sun. Astronauts ride a rocket to reach the moon." },
  { id: "machines", subject: "Science", grade: "Grades 3–5", title: "Simple machines", text:
    "Simple machines make hard work easier. A lever helps you lift something heavy using less force. A ramp lets you push a heavy box up instead of lifting it. A pulley uses a rope and a wheel to lift a load. Put a few machines together and you've basically built a robot." },
  { id: "electricity", subject: "Science", grade: "Grades 4–6", title: "Electric circuits", text:
    "Electricity needs a complete path called a circuit. A battery pushes energy through the wire. The energy reaches the light bulb and makes it glow. If you cut the wire, the circuit breaks and the light goes out. A switch is just a safe way to open and close the circuit." },
  { id: "body", subject: "Science", grade: "Grades 3–6", title: "How your body gets oxygen", text:
    "Your lungs breathe in oxygen from the air. The heart pumps blood all around your body. Blood carries oxygen to every muscle. Your muscles use that oxygen to make energy so you can move. Then your lungs breathe out carbon dioxide." },
  { id: "volcanoes", subject: "Science", grade: "Grades 3–6", title: "Volcanoes", text:
    "Deep underground, rock melts into hot magma. Pressure pushes the magma up toward the surface. When a volcano erupts, the magma pours out as lava. The lava cools and hardens into new rock. Over many eruptions, the volcano grows into a mountain." },
  { id: "light", subject: "Science", grade: "Grades 4–7", title: "Light and color", text:
    "Light travels from the sun to Earth in about eight minutes. Sunlight looks white, but a prism splits it into a rainbow. Our eyes see color when light bounces off objects and into the eye. A telescope collects light so we can see distant stars." },
  { id: "dinosaurs", subject: "Science", grade: "Grades 1–4", title: "Dinosaurs and fossils", text:
    "Dinosaurs lived on Earth millions of years ago. When a dinosaur died, mud and sand covered its bones. Over time, the bones turned into fossils made of stone. Scientists dig up fossils and study them to learn how dinosaurs lived." },

  // ---------------- History & civics ----------------
  { id: "egypt", subject: "History", grade: "Grades 4–7", title: "Ancient Egypt", text:
    "Ancient Egypt grew up along the Nile River. Every year the river flooded and left rich soil for farmers to grow wheat. The pharaoh ruled as king and built giant pyramids. Workers moved huge stones to build each pyramid. Scribes wrote records on papyrus scrolls." },
  { id: "french-revolution", subject: "History", grade: "Grades 7–10", title: "The French Revolution", text:
    "In 1789, anger at the king and queen boiled over into revolution. Citizens demanded freedom and a voice in their government. It became a war fought not just with soldiers, but with new ideas about democracy and trade." },
  { id: "industrial", subject: "History", grade: "Grades 6–9", title: "The Industrial Revolution", text:
    "In the 1800s, the Industrial Revolution changed how people worked. Steam engines powered new factories. Many families moved from farms to crowded cities. Trains carried coal and goods across the country. Workers formed unions to demand fair pay and safer factories." },
  { id: "democracy", subject: "History", grade: "Grades 3–6", title: "How democracy works", text:
    "In a democracy, citizens choose their leaders. People vote in an election to pick a president. Congress writes the laws. Courts decide what the laws mean. A newspaper helps citizens learn the facts before they vote." },
  { id: "explorers", subject: "History", grade: "Grades 4–7", title: "Age of exploration", text:
    "Long ago, explorers sailed ships across the ocean to find new trade routes. A compass helped sailors find north. They traded gold and spices with other countries. New maps showed the lands they discovered." },

  // ---------------- Math ----------------
  { id: "fractions", subject: "Math", grade: "Grades 2–4", title: "Fractions", text:
    "A fraction shows part of a whole. If you cut a pizza into four equal slices, each slice is one quarter. Two quarters make one half. Four quarters equal the whole pizza." },
  { id: "shapes", subject: "Math", grade: "Grades K–3", title: "Shapes", text:
    "A triangle has three sides and three corners. A square has four equal sides. A circle has no corners at all. Stack squares into three dimensions and you get a cube." },
  { id: "measurement", subject: "Math", grade: "Grades 2–4", title: "Measuring things", text:
    "We use a ruler to measure length. A scale measures weight. A thermometer measures temperature. A clock measures time, and a calendar keeps track of days." },

  // ---------------- Reading & arts ----------------
  { id: "story", subject: "Reading", grade: "Grades 2–5", title: "Parts of a story", text:
    "Every story has characters, a setting, and a plot. The author writes about a problem the characters must solve. The plot builds to an exciting climax. In the end, the hero solves the problem and the story wraps up." },
  { id: "research", subject: "Reading", grade: "Grades 4–7", title: "Doing research", text:
    "Good research starts with a question. You collect clues from books and the internet. A detective checks the evidence before trusting it. Then you write your answer in your own words." },

  // ---------------- Health ----------------
  { id: "habits", subject: "Health", grade: "Grades K–4", title: "Healthy habits", text:
    "Healthy habits keep your body strong. Eating fruit and vegetables gives you energy. Sleep helps your brain remember what you learned. Washing your hands with soap stops germs from spreading. Exercise makes your heart and muscles stronger." },
  { id: "immune", subject: "Health", grade: "Grades 4–7", title: "Your immune system", text:
    "Your immune system protects you from germs. When a virus enters the body, white blood cells attack it. A vaccine trains the immune system to recognize the virus early. That shield of protection keeps you healthy." },

  // ---------------- Getting started ----------------
  // Plato telling a class (or a room of teachers) what it is, in its own pictures. Last here, so the water cycle stays the
  // first lesson (the one the tour shows as its example); the lesson list puts it at the top, under Getting started.
  { id: "welcome", subject: "Getting started", grade: "About a minute", title: "Welcome to Plato", text:
    "Welcome to Plato: as you teach, it draws your ideas on the board. Students see what they hear, so new ideas are easier to follow and remember. Pick a ready-made lesson, and Plato plays it at your pace. Or read it aloud, and the microphone follows along in the script. In Just talk there's no script at all: teach the way you always do. Each idea links to the one before, building a flow chart of the whole talk. Name a big topic, like the water cycle, and its labelled diagram appears. If a drawing misses the mark, tap its word and choose another. Write lessons of your own too, with your photos and slides. Nothing said in class is ever recorded or kept. Now it's your turn: start talking, open a lesson, or write one." }
];

// Hand-tuned scenes for the library lessons (same shape as Claude's plan).
(function(){
  function P(s, r, v, o, l, x){
    x = x || {};
    var p = { show: true, subjects: s, relation: r, verb: v || "", objects: o || [], labels: l || {} };
    if (x.then) p.then = { relation: x.then[0], verb: x.then[1], objects: x.then[2] };
    if (x.set) p.setting = x.set;
    if (x.cap) p.caption = x.cap;
    return p;
  }
  var PLANS = {
    "welcome": {
      // one storyboard on lined paper, and no picture twice: each sentence shows something the others don't (7 is the water
      // cycle's own diagram, which naming the topic brings up)
      1: P(["person"], "leads", "draws", ["chalkboard"], { person: "you teach", chalkboard: "the board" }, { set: "class" }),
      2: P(["eye", "ear"], "leads", "easier to follow", ["brain"], { eye: "see", ear: "hear", brain: "remember" }, { set: "class" }),
      3: P(["book"], "leads", "plays at", ["speedometer"], { book: "ready-made lesson", speedometer: "your pace" }, { set: "class" }),
      4: P(["microphone"], "leads", "follows along", ["scroll"], { microphone: "read aloud", scroll: "script" }, { set: "class" }),
      5: P(["speech", "notebook"], "not", "no", [], { speech: "just talk", notebook: "script" }, { set: "class" }),
      6: P(["idea2"], "becomes", "links into", ["sorting"], { idea2: "each idea", sorting: "flow chart" }, { set: "class" }),
      8: P(["hand"], "leads", "choose another", ["thumbsup"], { hand: "tap its word", thumbsup: "a better one" }, { set: "class" }),
      9: P(["pencil", "camera", "easel"], "and", "", [], { pencil: "lessons", camera: "photos", easel: "slides" }, { set: "class" }),
      10: P(["group", "video"], "not", "never", [], { group: "class", video: "recorded" }, { set: "class" }),
      11: P(["choice"], null, "", [], { choice: "your turn" }, { set: "class" })
    },
    "photosynthesis": {
      1: P(["sprout"], "becomes", "make their own", ["apple"], { sprout: "plants", apple: "food" }),
      3: P(["sprout"], "pulls", "pull up", ["drop"], { sprout: "roots", drop: "water" }, { set: "land" }),
      4: P(["leaf"], "needs", "takes in", ["co2"], { co2: "carbon dioxide" }),
      5: P(["drop", "co2"], "becomes", "turns into", ["sugar"], { drop: "water", co2: "carbon dioxide" }, { set: "land" }),
      6: P(["sprout"], "leads", "releases", ["oxygen"], { sprout: "plant" }, { set: "land" })
    },
    "food-chain": {
      1: P(["sun"], null, "", [], { sun: "the sun" }, { set: "land" }),
      2: P(["sun"], "powers", "helps grow", ["grass"], { sun: "sunlight" }),
      5: P(["mushroom"], "splits", "break down", ["fox"], { mushroom: "decomposers" }),
      6: P(["grass", "rabbit", "fox"], "cycle", "starts again", [], {}, { cap: "The food chain starts again" })
    },
    "butterfly": {
      1: P(["leaf"], "contains", "on a leaf", ["egg"], { egg: "tiny egg" }),
      3: P(["caterpillar"], "needs", "eats", ["leaf"], { leaf: "leaves" }),
      4: P(["caterpillar"], "becomes", "wraps in", ["cocoon"], { cocoon: "chrysalis" }),
      5: P(["cocoon"], "becomes", "transforms into", ["butterfly"], { cocoon: "chrysalis" }),
      6: P(["butterfly", "egg", "caterpillar"], "cycle", "repeats", [], {}, { cap: "The life cycle repeats" })
    },
    "matter": {
      1: P(["snowflake", "drop", "vapor"], "and", "", [], { snowflake: "solid", drop: "liquid", vapor: "gas" }, { set: "lab" }),
      2: P(["snowflake"], "contains", "packed tight", ["atom"], { snowflake: "ice (solid)", atom: "molecules" }, { set: "lab" }),
      3: P(["flame"], "heats", "melts", ["snowflake"], { flame: "heat", snowflake: "ice", drop: "liquid water" }, { then: ["becomes", "becomes", ["drop"]], set: "lab" }),
      5: P(["vapor"], "cools", "cooling", ["drop"], { vapor: "steam", drop: "water" }, { set: "lab" })
    },
    "solar-system": {
      1: P(["sun"], null, "", [], { sun: "our star, the sun" }, { set: "space" }),
      3: P(["globe", "sun"], "cycle", "orbits", [], { globe: "Earth" }, { set: "space", cap: "Earth orbits the sun once a year" }),
      5: P(["comet"], "contains", "made of", ["snowflake", "rock"], { snowflake: "ice" }, { set: "space" })
    },
    "machines": {
      1: P(["gear"], null, "", [], { gear: "simple machines" }),
      2: P(["lever"], "pulls", "lifts", ["cube"], { cube: "something heavy" }, { set: "lab" }),
      3: P(["ramp"], "leads", "helps push", ["cube"], { cube: "heavy box" }, { set: "lab" }),
      4: P(["pulley"], "pulls", "lifts", ["cube"], { cube: "a load" }, { set: "lab" })
    },
    "electricity": {
      2: P(["battery"], "powers", "pushes energy", ["plug"], { plug: "wire" }),
      3: P(["bolt"], "powers", "makes it glow", ["bulb"], { bolt: "energy", bulb: "light bulb" }),
      4: P(["plug"], "splits", "cut", ["bulb"], { plug: "cut wire", bulb: "light goes out" }),
      5: P(["hand"], "leads", "flips the switch", ["plug"], { hand: "you", plug: "circuit" }, { set: "lab" })
    },
    "body": {
      1: P(["lungs"], "needs", "breathe in", ["oxygen"], {}),
      2: P(["heart"], "leads", "pumps blood to", ["person"], { person: "your body" }, { set: "bio" }),
      3: P(["oxygen"], "leads", "carried to", ["muscle"], { muscle: "every muscle" }),
      4: P(["oxygen"], "powers", "fuels", ["muscle"], { muscle: "muscles", bolt: "energy" }, { then: ["becomes", "make", ["bolt"]] }),
      5: P(["lungs"], "leads", "breathe out", ["co2"], { co2: "carbon dioxide" })
    },
    "volcanoes": {
      1: P(["rock"], "heats", "melts into", ["flame"], { flame: "magma" }),
      2: P(["flame"], "rises", "pushed up", ["volcano"], { flame: "magma", volcano: "the surface" }),
      3: P(["volcano"], "leads", "erupts", ["flame"], { flame: "lava" }),
      4: P(["flame"], "cools", "cools & hardens", ["rock"], { flame: "lava", rock: "new rock" }),
      5: P(["volcano"], "becomes", "grows into", ["mountain"], { volcano: "many eruptions" })
    },
    "light": {
      1: P(["sun"], "leads", "8 minutes", ["globe"], { globe: "Earth" }, { set: "space" }),
      2: P(["sun"], "leads", "shines into", ["prism"], { sun: "sunlight" }, { then: ["splits", "splits into", ["rainbow"]] }),
      3: P(["palette"], "leads", "bounce into", ["eye"], { palette: "colors" }, { set: "lab" }),
      4: P(["telescope"], "needs", "collects light", ["star"], { star: "distant stars" }, { set: "space" })
    },
    "dinosaurs": {
      1: P(["dinosaur"], null, "", [], {}, { set: "land" }),
      2: P(["rock"], "contains", "buried", ["bone"], { rock: "mud & sand", bone: "bones" }, { set: "land" }),
      3: P(["bone"], "becomes", "turned into", ["fossil"], { bone: "bones", fossil: "stone fossils" }, { set: "land" }),
      4: P(["person"], "needs", "study", ["fossil"], { person: "scientists" }, { set: "land" })
    },
    "egypt": {
      1: P(["pyramid"], "needs", "grew along", ["river"], { pyramid: "Egypt", river: "Nile River" }, { set: "history" }),
      2: P(["river"], "leads", "floods feed", ["wheat"], { river: "Nile floods" }, { set: "land" }),
      3: P(["crown"], "becomes", "built", ["pyramid"], { crown: "pharaoh", pyramid: "pyramids" }),
      4: P(["group"], "pulls", "moved", ["rock"], { group: "workers", rock: "huge stones" }, { then: ["becomes", "to build", ["pyramid"]] }),
      5: P(["quill"], "wants", "wrote", ["scroll"], { quill: "scribes", scroll: "papyrus scrolls" })
    },
    "industrial": {
      1: P(["factory"], "leads", "changed", ["group"], { factory: "industry", group: "workers" }),
      3: P(["farm"], "leads", "moved to", ["city"], { farm: "farms", city: "cities" }, { set: "town" }),
      4: P(["train"], "leads", "carried", ["rock", "coins"], { rock: "coal", coins: "goods" }),
      5: P(["group"], "wants", "demanded", ["coins", "shield"], { group: "unions", coins: "fair pay", shield: "safety" })
    },
    "democracy": {
      1: P(["group"], "leads", "choose", ["person"], { group: "citizens", person: "leaders" }, { set: "history" }),
      2: P(["group"], "leads", "vote", ["ballot"], { group: "people", ballot: "election", person: "president" }, { then: ["leads", "to pick", ["person"]] }),
      3: P(["columns"], "wants", "writes", ["scroll"], { columns: "Congress", scroll: "laws" }),
      4: P(["scale"], "leads", "decide", ["scroll"], { scale: "courts", scroll: "what laws mean" }, { set: "history" }),
      5: P(["newspaper"], "leads", "informs", ["group"], { group: "citizens" })
    },
    "explorers": {
      1: P(["ship"], "leads", "sailed across", ["wave"], { ship: "explorers", wave: "ocean", map: "trade routes" }, { then: ["leads", "to find", ["map"]] })
    },
    "fractions": {
      1: P(["pizza"], null, "", [], { pizza: "part of a whole" }),
      2: P(["whole"], "splits", "cut into 4", ["slice"], { whole: "pizza", slice: "one quarter" }),
      3: P(["slice"], "becomes", "two make", ["half"], { slice: "2 quarters", half: "one half" }),
      4: P(["slice"], "becomes", "four make", ["whole"], { slice: "4 quarters", whole: "the whole pizza" })
    },
    "shapes": {
      4: P(["square"], "becomes", "stack into 3D", ["cube"], { square: "squares" })
    },
    "measurement": {
      1: P(["ruler"], null, "", [], { ruler: "length" }),
      2: P(["scale"], null, "", [], { scale: "weight" }),
      3: P(["thermometer"], null, "", [], { thermometer: "temperature" }),
      4: P(["clock", "calendar"], "and", "", [], { clock: "time", calendar: "days" })
    },
    "story": {
      1: P(["person", "map", "puzzle"], "and", "", [], { person: "characters", map: "setting", puzzle: "plot" }, { set: "class" }),
      2: P(["quill"], "wants", "writes about", ["question"], { quill: "author", question: "a problem" }),
      3: P(["puzzle"], "rises", "builds to", ["trophy"], { puzzle: "plot", trophy: "climax" }),
      4: P(["person"], "leads", "solves", ["question"], { person: "hero", question: "problem", book: "the end" }, { then: ["leads", "then", ["book"]] })
    },
    "research": {
      1: P(["question"], null, "", [], { question: "a question" }),
      2: P(["person"], "needs", "collect clues", ["book", "computer"], { person: "you", book: "books", computer: "internet" }, { set: "class" }),
      3: P(["magnifier"], "needs", "checks", ["scroll"], { magnifier: "detective", scroll: "evidence" }),
      4: P(["person"], "wants", "writes", ["speech"], { person: "you", speech: "your own words" }, { set: "class" })
    },
    "habits": {
      1: P(["heart", "muscle"], "and", "", [], { heart: "healthy body", muscle: "strong" }),
      2: P(["apple", "carrot"], "powers", "give", ["bolt"], { apple: "fruit", carrot: "vegetables", bolt: "energy" }, { set: "land" }),
      3: P(["bed"], "leads", "helps", ["brain"], { bed: "sleep", brain: "memory" }),
      4: P(["soap"], "versus", "stops", ["virus"], { virus: "germs" }),
      5: P(["person"], "leads", "makes stronger", ["heart", "muscle"], { person: "exercise", heart: "heart", muscle: "muscles" }, { set: "bio" })
    },
    "immune": {
      1: P(["shield"], "versus", "protects from", ["virus"], { shield: "immune system", virus: "germs" }),
      2: P(["cell"], "versus", "attack", ["virus"], { cell: "white blood cells" }),
      3: P(["pill"], "leads", "trains", ["shield"], { pill: "vaccine", shield: "immune system" }),
      4: P(["shield"], "leads", "keeps healthy", ["person"], { shield: "protection", person: "you" }, { set: "bio" })
    }
  };
  LESSONS.forEach(function(L){ L.plan = PLANS[L.id] || {}; });
})();
