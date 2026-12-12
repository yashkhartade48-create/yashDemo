import React from 'react';
import { GameProvider, useGame } from './state/GameContext.jsx';
import { TitleScreen } from './components/TitleScreen.jsx';
import { TopBar } from './components/TopBar.jsx';
import { Toolbar } from './components/Toolbar.jsx';
import { GameCanvas } from './components/GameCanvas.jsx';
import { BottomBar } from './components/BottomBar.jsx';
import { TutorialModal } from './components/TutorialModal.jsx';
import { JournalResult } from './components/JournalResult.jsx';

function InkwellShell() {
  const {
    ui,
    dispatch,
    startBlankBuild,
    loadSampleWorld,
    handleBackToBuild,
    handleBreatheLife
  } = useGame();

  const renderTutorial = ui.showTutorial && (
    <TutorialModal
      step={ui.tutorialStep}
      onNext={() => dispatch({ type: 'SET_TUTORIAL', step: ui.tutorialStep + 1 })}
      onPrev={() => dispatch({ type: 'SET_TUTORIAL', step: Math.max(0, ui.tutorialStep - 1) })}
      onClose={() => dispatch({ type: 'SET_TUTORIAL', show: false })}
    />
  );

  if (ui.screen === 'title') {
    return (
      <>
        <TitleScreen
          onStartBlank={startBlankBuild}
          onStartSample={loadSampleWorld}
          onOpenTutorial={() => dispatch({ type: 'SET_TUTORIAL', show: true, step: 0 })}
        />
        {renderTutorial}
      </>
    );
  }

  if (ui.screen === 'result') {
    return (
      <JournalResult
        result={ui.result}
        onBackToBuild={handleBackToBuild}
        onPlayAgain={handleBreatheLife}
        onNewBlank={startBlankBuild}
      />
    );
  }

  return (
    <div className="notebook-shell">
      <TopBar />
      <div className="workspace">
        <Toolbar />
        <GameCanvas />
      </div>
      <BottomBar />
      {renderTutorial}
    </div>
  );
}

export function App() {
  return (
    <GameProvider>
      <InkwellShell />
    </GameProvider>
  );
}
