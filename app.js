const projects = {
  runi: {
    title: "Runi",
    type: "Android running app · Team project",
    summary: "Runi lets runners compete against recorded runs. I worked on the C++ content pipeline, progression and rewards, and the workflow for bringing interface layouts into Android.",
    sections: [
      ["Problem and constraints", "Challenge thresholds, rewards, and race presets needed to be editable without rebuilding the C++ app. A reload also had to preserve entities already in use and keep the app working if a file was invalid or missing."],
      ["What I built", "I moved five content types to JavaScript Object Notation (JSON), built validation for fields, types, and references, and added runtime reloads. I also built a Figma exporter and connected four simulation controls so teammates could preview layouts on Android."],
      ["Failure cases and changes", "I tested missing files, invalid values, failed scene restores, and attempts to claim the same reward twice. I made reloads and restores replace the live data only after validation, and prevented a completed goal from awarding experience points twice."],
      ["Outcome", "Valid edits apply to newly created entities while entities already in use keep their values. Invalid reloads display an error and preserve the last valid content. Teammates can tune progression in JSON and test layout changes on Android without rebuilding the app."],
    ],
  },
  tower: {
    title: "Tower Buggy",
    type: "Tower defence game · C",
    summary: "I built the collision and enemy systems for a tower defence game in C.",
    sections: [
      ["Problem and constraints", "The tower defence game needed enemies with distinct roles while keeping enemy behaviour and collision handling reusable in C."],
      ["Enemy variety", "I designed a shared enemy structure for the Tank, Mage, and Assassin. Each archetype had individually tuned stats and visuals, so a wave could mix enemies with distinct roles."],
      ["Collision", "I implemented the collision system to handle interactions between game objects during play. The project demonstrates how a reusable collision system and independently tuned enemy archetypes fit together."],
    ],
  },
  revenge: {
    title: "Revenge of YK",
    type: "Typing game · C++ and Alpha Engine",
    summary: "I developed two gameplay systems that change what the player has to respond to during a typing game.",
    sections: [
      ["Problem and constraints", "The core loop asks players to type enemy words before they reach the ground. The first power-up interaction required a mouse click, which interrupted typing while enemies were still active."],
      ["What I changed in C++", "I replaced mouse activation with the number key that corresponds to each drop. Players could then activate time slow or a damage shield and return to typing without moving a hand to the mouse. I also added random weather events that change gameplay mid-run."],
      ["Browser demo checks", "In the browser edition, a shielded enemy contact preserves health, time slow reduces enemy movement, and valid words are ignored during a thunder stun. Scoring works again after the stun ends."],
      ["Outcome", "The playable browser edition lets you try the typing loop, power-ups, and weather alongside the trailer from the original project."],
    ],
  },
};

const dialog = document.querySelector("dialog");
const title = document.getElementById("project-title");
const type = document.getElementById("project-type");
const summary = document.getElementById("project-summary");
const sections = document.getElementById("project-sections");

for (const button of document.querySelectorAll("[data-project]")) {
  button.addEventListener("click", () => {
    const project = projects[button.dataset.project];
    title.textContent = project.title;
    type.textContent = project.type;
    summary.textContent = project.summary;
    sections.replaceChildren();
    for (const [heading, copy] of project.sections) {
      const label = document.createElement("h3");
      label.textContent = heading;
      const paragraph = document.createElement("p");
      paragraph.textContent = copy;
      sections.append(label, paragraph);
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}

dialog.querySelector(".close").addEventListener("click", () => dialog.close());
