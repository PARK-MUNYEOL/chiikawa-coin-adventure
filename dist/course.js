const stageSeconds = 30;
const course = [
 {speed: 510, interval: 1.48, type: 'mushroom', tallChance: 0, pairChance: 0},
 {speed: 575, interval: 1.39, type: 'cake', tallChance: 0, pairChance: .45},
 {speed: 640, interval: 1.30, type: 'cloud', tallChance: .35, pairChance: .55},
 {speed: 705, interval: 1.24, type: 'reed', tallChance: .45, pairChance: .65},
 {speed: 765, interval: 1.18, type: 'crystal', tallChance: .55, pairChance: .75},
 {speed: 825, interval: 1.12, type: 'lantern', tallChance: .65, pairChance: .85}
];
const courseSeconds = stageSeconds * course.length;

function hazardPattern(stage, random) {
 const tall = random() < stage.tallChance;
 const hazards = [{offset: 0, w: tall ? 55 : 48, h: tall ? 115 : 65}];
 if (random() < stage.pairChance) {
  hazards.push({offset: 90, w: 46, h: 58});
  if (stage.type === 'crystal' || stage.type === 'lantern') hazards.push({offset: 176, w: 44, h: 54});
 }
 return hazards;
}

if (typeof module !== 'undefined') module.exports = {course, stageSeconds, courseSeconds, hazardPattern};
