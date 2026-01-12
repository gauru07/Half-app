# CreaseCast

**Professional Live Cricket Scoring & Broadcast Graphics**

A professional cricket scoring application designed specifically to support live streaming and on-screen broadcast graphics. CreaseCast powers broadcast-quality scorecards, pop-ups, and overlays, similar to professional cricket TV coverage.

## Features

### Core Scoring
- **Ball-by-ball scoring** - Record every delivery accurately
- **Complete wicket handling** - All wicket types including run out, caught, bowled, LBW, hit wicket, and retired hurt
- **Advanced Run Out** - Multi-step run out dialog with delivery type, dismissed player, runs completed, and fielder selection
- **Extras handling** - Wide and No Ball with additional runs (0-6 beyond mandatory 1 run)
- **Special cases** - Handles run out without ball, run out on wide/no ball, non-striker run outs

### Broadcast Features
- **Live Scorecard** - Professional broadcast-ready scorecard display
- **Real-time statistics** - Batsman and bowler stats (runs, balls, 4s, 6s, wickets, economy)
- **CRR and RRR** - Current and required run rates calculated accurately
- **This Over timeline** - Visual display with proper formatting (W, RO, NB, WD)
- **Player status cards** - Striker (with star indicator), Non-Striker, and Bowler displays

### Match Management
- **Strict validation** - Striker, Non-Striker, and Bowler must be selected before scoring
- **Manual strike swap** - Undo-safe strike rotation
- **Player selection** - Easy player changes with validation
- **Over management** - Automatic over completion and bowler changes
- **Second innings** - Full support with target calculation

### Professional Design
- **Premium dark theme** - Broadcast-inspired design
- **Stable UI** - No jumping, fixed layouts, professional feel
- **Broadcast pop-ups** - Clean, minimal, non-intrusive modals
- **Sponsor-friendly** - Professional appearance suitable for tournaments

### Undo System
- **Full undo support** - Every action is undoable
- **Safe operations** - No data loss, complete state restoration
- **Live stream safe** - Undo works even during live broadcasts

## Getting Started

### Prerequisites

- Node.js 18+ and npm/yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open your browser to the URL shown (typically http://localhost:5173)

### Building for Production

```bash
npm run build
```

The built files will be in the `dist` directory.

## Usage

1. **Match Setup**: Configure teams, players (minimum 11 per team), toss winner, and toss decision
2. **Start Innings**: Begin the first innings (striker, non-striker, and bowler are automatically selected)
3. **Select Players**: Ensure striker, non-striker, and bowler are selected before scoring
4. **Record Balls**: Use the ball entry interface to record each delivery
   - Normal balls: 0, 1, 2, 3, 4, 6
   - Wide/No Ball: Mandatory 1 run + additional runs (0-6)
   - Bye/Leg Bye: Select runs
5. **Record Wickets**: Use the wicket dialog for accurate wicket recording
   - Run Out opens advanced multi-step dialog
   - Other wickets use streamlined dialog
6. **View Statistics**: Monitor batsman and bowler statistics in real-time
7. **Undo**: Use the undo button to revert any action
8. **Swap Strike**: Manually swap striker and non-striker when needed

## Cricket Rules Implementation

The application strictly follows cricket laws:

- Legal deliveries only count as balls faced
- Wide and no ball don't rotate strike unless runs are scored
- Strike rotates on odd runs and at end of over
- Out batsmen cannot bat again (except retired hurt)
- All wicket types handled according to laws
- Extras correctly calculated and displayed
- Run out scenarios handled accurately (legal ball, no ball, wide, no ball bowled)

## Technology Stack

- React 18
- TypeScript
- Zustand (state management)
- Vite (build tool)

## Design Philosophy

- **Accuracy over speed** - Every action must be correct
- **Stability over animation** - UI must never shift or break
- **Broadcast correctness** - Professional appearance and behavior
- **Undo-safe operations** - All mistakes must be reversible

## License

Professional use - Tournament grade scoring application
