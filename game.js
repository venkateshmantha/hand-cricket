// === Hand Cricket ===

const CHOICES = [0, 1, 2, 4, 6];

const state = {
  phase: 'SETUP',           // SETUP | BATTING | BOWLING | BREAK | RESULT
  playerName: 'You',
  innings: 1,
  battingSide: 'PLAYER',    // PLAYER | AI - who is batting this innings
  scores: { player: 0, ai: 0 },
  balls: { player: 0, ai: 0 },
  target: null,
  history: [[], []],        // per innings: { playerPick, aiPick, runs, out, defense, batter }
  lastBall: null,
  animating: false,
};

// === Commentary ===
const commentary = {
  0: [
    "Solid defense, no run.",
    "Blocked. Dot ball.",
    "Watchful. Nothing taken.",
    "Defended back to the bowler.",
    "No run there."
  ],
  1: [
    "Tucked away for a single.",
    "Quick single taken!",
    "Pushed for one.",
    "Nudged into the gap. 1 run.",
    "Stolen! A single."
  ],
  2: [
    "Driven for a couple.",
    "Two runs, well placed.",
    "Worked into the gap for two.",
    "Hustles back for the second!",
    "A brace of runs."
  ],
  4: [
    "FOUR! Beautifully timed.",
    "Cracked through the covers — FOUR!",
    "Pierced the field. FOUR runs!",
    "Sweetly struck — to the boundary!",
    "FOUR! Up and over the in-field."
  ],
  6: [
    "SIX! Into the stands!",
    "Massive hit — SIX!",
    "Out of the park! SIX runs!",
    "SIX! That's a monster.",
    "Cleared the rope with ease — SIX!"
  ],
  OUT_BAT: [
    "OUT! Read like a book!",
    "GONE! Same number — clean bowled!",
    "OUT! The bowler called it perfectly.",
    "Caught out by the read! OUT.",
    "OUT! What a pick by the bowler!"
  ],
  OUT_BOWL: [
    "GOT HIM! You read it perfectly!",
    "WICKET! Same number, you nailed it!",
    "GONE! What a brilliant guess!",
    "OUT! Right on the money!",
    "WICKET! Cleaned up!"
  ],
  DEFENSE: [
    "Defended! Safe — 0 can't get you out.",
    "Solid block. No damage.",
    "Wisely defended. Still in.",
    "Careful play, no risk taken.",
    "Played out the dot."
  ]
};

function getCommentary(key) {
  const arr = commentary[key];
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomChoice() {
  return CHOICES[Math.floor(Math.random() * CHOICES.length)];
}

// === DOM refs ===
const $ = (id) => document.getElementById(id);
const els = {
  setup: $('setup-screen'),
  game: $('game-screen'),
  playerNameInput: $('player-name'),
  startBtn: $('start-btn'),

  inningsBadge: $('innings-badge'),
  playerCard: $('player-card'),
  aiCard: $('ai-card'),
  playerDisplayName: $('player-display-name'),
  playerScore: $('player-score'),
  playerBalls: $('player-balls'),
  playerStatus: $('player-status'),
  aiScore: $('ai-score'),
  aiBalls: $('ai-balls'),
  aiStatus: $('ai-status'),

  targetBanner: $('target-banner'),
  targetScore: $('target-score'),
  targetNeed: $('target-need'),
  chaseBarContainer: $('chase-bar-container'),
  chaseBar: $('chase-bar'),

  rolePrompt: $('role-prompt'),
  duelPanel: $('duel-panel'),
  leftLabel: $('left-label'),
  rightLabel: $('right-label'),
  playerHand: $('player-hand'),
  playerHandText: $('player-hand-text'),
  aiHand: $('ai-hand'),
  aiHandText: $('ai-hand-text'),

  choices: $('choices'),
  choiceBtns: document.querySelectorAll('.choice-btn'),
  history: $('ball-history'),
  commentary: $('commentary'),

  inningsBreak: $('innings-break'),
  inningsSummary: $('innings-summary'),
  targetAnnounce: $('target-announce'),
  continueBtn: $('continue-btn'),

  resultOverlay: $('result-overlay'),
  resultIcon: $('result-icon'),
  resultTitle: $('result-title'),
  resultSummary: $('result-summary'),
  finalPlayerName: $('final-player-name'),
  finalPlayerScore: $('final-player-score'),
  finalAiScore: $('final-ai-score'),
  finalPlayerCard: $('final-player-card'),
  finalAiCard: $('final-ai-card'),
  newGameBtn: $('new-game-btn'),
};

// === Game actions ===
function startMatch() {
  const name = els.playerNameInput.value.trim() || 'You';
  state.playerName = name;
  state.phase = 'BATTING';
  state.innings = 1;
  state.battingSide = 'PLAYER';
  state.scores = { player: 0, ai: 0 };
  state.balls = { player: 0, ai: 0 };
  state.target = null;
  state.history = [[], []];
  state.lastBall = null;
  state.animating = false;

  els.setup.classList.remove('active');
  els.game.classList.add('active');
  els.playerDisplayName.textContent = name;
  els.finalPlayerName.textContent = name;

  resetHands();
  render();
}

function pick(playerPick) {
  if (state.animating) return;
  if (state.phase !== 'BATTING' && state.phase !== 'BOWLING') return;

  const aiPick = randomChoice();
  const isPlayerBatting = state.battingSide === 'PLAYER';
  const batterPick = isPlayerBatting ? playerPick : aiPick;
  const bowlerPick = isPlayerBatting ? aiPick : playerPick;

  const matched = batterPick === bowlerPick;
  const defense = matched && batterPick === 0;
  const out = matched && !defense;

  const ball = {
    playerPick,
    aiPick,
    batter: state.battingSide,
    runs: out ? 0 : batterPick,
    out,
    defense,
  };

  // Update score / balls
  if (!out) {
    if (isPlayerBatting) {
      state.scores.player += batterPick;
      state.balls.player += 1;
    } else {
      state.scores.ai += batterPick;
      state.balls.ai += 1;
    }
  } else {
    if (isPlayerBatting) state.balls.player += 1;
    else state.balls.ai += 1;
  }

  state.history[state.innings - 1].push(ball);
  state.lastBall = ball;
  state.animating = true;

  render();

  // Decide next phase
  setTimeout(() => {
    state.animating = false;

    if (out) {
      handleInningsEnd();
      return;
    }

    // Check chase win in 2nd innings
    if (state.innings === 2) {
      const chasingScore = state.battingSide === 'PLAYER' ? state.scores.player : state.scores.ai;
      if (chasingScore >= state.target) {
        showResult();
        return;
      }
    }

    render();
  }, 850);
}

function handleInningsEnd() {
  if (state.innings === 1) {
    const firstScore = state.battingSide === 'PLAYER' ? state.scores.player : state.scores.ai;
    state.target = firstScore + 1;
    state.phase = 'BREAK';
    showInningsBreak();
  } else {
    showResult();
  }
}

function showInningsBreak() {
  const firstScore = state.battingSide === 'PLAYER' ? state.scores.player : state.scores.ai;
  const batterName = state.battingSide === 'PLAYER' ? state.playerName : 'AI';
  els.inningsSummary.textContent = `${batterName} scored ${firstScore} run${firstScore === 1 ? '' : 's'}.`;
  els.targetAnnounce.textContent = `Target: ${state.target}`;
  els.inningsBreak.classList.remove('hidden');
  render();
}

function startSecondInnings() {
  state.innings = 2;
  state.battingSide = state.battingSide === 'PLAYER' ? 'AI' : 'PLAYER';
  state.phase = state.battingSide === 'PLAYER' ? 'BATTING' : 'BOWLING';
  state.lastBall = null;
  els.inningsBreak.classList.add('hidden');
  resetHands();
  render();
}

function showResult() {
  state.phase = 'RESULT';
  const ps = state.scores.player;
  const as = state.scores.ai;

  let title, icon, summary;
  if (ps > as) {
    title = `${state.playerName} won!`;
    icon = '🏆';
    summary = `Won by ${ps - as} run${ps - as === 1 ? '' : 's'}.`;
    els.finalPlayerCard.classList.add('winner');
    els.finalAiCard.classList.remove('winner');
  } else if (as > ps) {
    title = 'AI won!';
    icon = '🤖';
    summary = `AI won by ${as - ps} run${as - ps === 1 ? '' : 's'}.`;
    els.finalAiCard.classList.add('winner');
    els.finalPlayerCard.classList.remove('winner');
  } else {
    title = "It's a tie!";
    icon = '🤝';
    summary = `Both finished on ${ps}.`;
    els.finalPlayerCard.classList.remove('winner');
    els.finalAiCard.classList.remove('winner');
  }

  els.resultTitle.textContent = title;
  els.resultIcon.textContent = icon;
  els.resultSummary.textContent = summary;
  els.finalPlayerScore.textContent = ps;
  els.finalAiScore.textContent = as;
  els.resultOverlay.classList.remove('hidden');
  render();
}

function newMatch() {
  els.resultOverlay.classList.add('hidden');
  els.inningsBreak.classList.add('hidden');
  els.finalPlayerCard.classList.remove('winner');
  els.finalAiCard.classList.remove('winner');
  state.phase = 'SETUP';
  els.game.classList.remove('active');
  els.setup.classList.add('active');
  els.playerNameInput.value = '';
  resetHands();
}

function resetHands() {
  els.playerHand.className = 'hand-circle';
  els.aiHand.className = 'hand-circle';
  els.playerHandText.textContent = '?';
  els.aiHandText.textContent = '?';
  els.history.innerHTML = '';
}

// === Render ===
function render() {
  // Innings badge
  els.inningsBadge.textContent = state.innings === 1 ? '1st Innings' : '2nd Innings';

  // Scoreboard
  els.playerScore.textContent = state.scores.player;
  els.aiScore.textContent = state.scores.ai;
  els.playerBalls.textContent = state.balls.player;
  els.aiBalls.textContent = state.balls.ai;

  const playerBatting = state.battingSide === 'PLAYER';
  els.playerCard.classList.toggle('active', playerBatting);
  els.aiCard.classList.toggle('active', !playerBatting);
  els.playerCard.classList.toggle('dim', !playerBatting);
  els.aiCard.classList.toggle('dim', playerBatting);
  els.playerStatus.textContent = playerBatting ? 'Batting' : 'Bowling';
  els.aiStatus.textContent = playerBatting ? 'Bowling' : 'Batting';

  // Role prompt
  if (state.phase === 'BATTING') {
    els.rolePrompt.textContent = 'You are batting — pick a number';
  } else if (state.phase === 'BOWLING') {
    els.rolePrompt.textContent = 'You are bowling — guess the AI\u2019s number';
  } else {
    els.rolePrompt.textContent = '';
  }

  // Duel labels
  els.leftLabel.textContent = state.playerName;
  els.rightLabel.textContent = 'AI';

  // Last ball reveal
  if (state.lastBall) {
    const { playerPick, aiPick, out, defense } = state.lastBall;
    const matched = playerPick === aiPick;

    els.playerHand.className = 'hand-circle reveal pick-' + playerPick;
    els.aiHand.className = 'hand-circle reveal pick-' + aiPick;
    els.playerHandText.textContent = playerPick;
    els.aiHandText.textContent = aiPick;

    if (out) {
      els.playerHand.classList.add('out');
      els.aiHand.classList.add('out');
    }

    // Commentary
    let key;
    if (defense) {
      key = 'DEFENSE';
    } else if (out) {
      key = state.battingSide === 'PLAYER' ? 'OUT_BAT' : 'OUT_BOWL';
    } else {
      const batterPick = state.battingSide === 'PLAYER' ? playerPick : aiPick;
      key = batterPick;
    }
    els.commentary.textContent = getCommentary(key);

    // Score pulse on the batting side if runs scored
    if (!out && !defense) {
      const scoreEl = state.battingSide === 'PLAYER' ? els.playerScore : els.aiScore;
      scoreEl.classList.remove('pulse');
      void scoreEl.offsetWidth;
      scoreEl.classList.add('pulse');
    }
  } else {
    els.commentary.textContent = state.phase === 'BOWLING'
      ? 'AI is batting. Pick a number to bowl!'
      : 'Pick a number to begin the innings!';
  }

  // Target banner & chase bar (innings 2)
  if (state.innings === 2 && state.target != null) {
    els.targetBanner.classList.remove('hidden');
    els.chaseBarContainer.classList.remove('hidden');
    els.targetScore.textContent = state.target;
    const chasingScore = state.battingSide === 'PLAYER' ? state.scores.player : state.scores.ai;
    const need = Math.max(0, state.target - chasingScore);
    const batterName = state.battingSide === 'PLAYER' ? state.playerName : 'AI';
    els.targetNeed.textContent = need > 0
      ? `${batterName} need ${need} to win`
      : `${batterName} reached the target!`;
    const pct = Math.min(100, (chasingScore / state.target) * 100);
    els.chaseBar.style.width = pct + '%';
  } else {
    els.targetBanner.classList.add('hidden');
    els.chaseBarContainer.classList.add('hidden');
  }

  // History pips (current innings only)
  renderHistory();

  // Disable buttons during animation or non-play phase
  const playable = (state.phase === 'BATTING' || state.phase === 'BOWLING') && !state.animating;
  els.choiceBtns.forEach((btn) => { btn.disabled = !playable; });
}

function renderHistory() {
  const balls = state.history[state.innings - 1] || [];
  els.history.innerHTML = '';
  balls.forEach((b) => {
    const pip = document.createElement('div');
    pip.className = 'ball-pip';
    if (b.out) {
      pip.classList.add('wicket');
      pip.textContent = 'W';
    } else {
      const batterPick = b.batter === 'PLAYER' ? b.playerPick : b.aiPick;
      if (batterPick === 0) pip.classList.add('dot');
      else if (batterPick === 4) pip.classList.add('four');
      else if (batterPick === 6) pip.classList.add('six');
      else pip.classList.add('run');
      pip.textContent = batterPick;
    }
    els.history.appendChild(pip);
  });
}

// === Event listeners ===
els.startBtn.addEventListener('click', startMatch);
els.playerNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') startMatch();
});
els.continueBtn.addEventListener('click', startSecondInnings);
els.newGameBtn.addEventListener('click', newMatch);
els.choiceBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const n = parseInt(btn.dataset.pick, 10);
    pick(n);
  });
});
