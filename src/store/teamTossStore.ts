/**
 * Team & Toss Store
 * Manages team and toss state with auto-save
 */

import { create } from 'zustand';
import type { TeamTossData, Player, TossDecision } from '../types/teamToss';
import { validateTeamToss, deriveTeamsFromToss } from '../utils/teamTossValidation';

const TEAM_TOSS_STORAGE_KEY = 'creasecast_teamToss_';

interface TeamTossStore {
  data: TeamTossData | null;
  matchId: string | null;
  validation: ReturnType<typeof validateTeamToss> | null;

  // Actions
  loadTeamToss: (matchId: string) => boolean;
  updateTeamName: (teamId: 'teamA' | 'teamB', name: string) => void;
  addPlayer: (teamId: 'teamA' | 'teamB', player: Player) => void;
  updatePlayer: (teamId: 'teamA' | 'teamB', playerId: string, updates: Partial<Player>) => void;
  removePlayer: (teamId: 'teamA' | 'teamB', playerId: string) => void;
  togglePlayingXI: (teamId: 'teamA' | 'teamB', playerId: string) => void;
  setTossWinner: (teamId: string) => void;
  setTossDecision: (decision: TossDecision) => void;
  confirmAndGoLive: () => Promise<boolean>;
  validate: () => void;
}

function getDefaultTeamToss(matchId: string): TeamTossData {
  const teamAId = `teamA_${matchId}`;
  const teamBId = `teamB_${matchId}`;

  return {
    teams: {
      teamA: {
        id: teamAId,
        name: 'Team A',
        squad: [],
        playingXI: [],
      },
      teamB: {
        id: teamBId,
        name: 'Team B',
        squad: [],
        playingXI: [],
      },
    },
    toss: {
      winnerTeamId: null,
      decision: null,
    },
    derived: {
      battingFirstTeamId: null,
      bowlingFirstTeamId: null,
    },
    system: {
      editable: true,
      confirmedAtUTC: null,
    },
  };
}

function saveTeamTossToStorage(matchId: string, data: TeamTossData): void {
  try {
    const key = `${TEAM_TOSS_STORAGE_KEY}${matchId}`;
    const serialized = JSON.stringify(data);
    localStorage.setItem(key, serialized);
  } catch (error) {
    console.error('Failed to save team & toss:', error);
  }
}

function loadTeamTossFromStorage(matchId: string): TeamTossData | null {
  try {
    const key = `${TEAM_TOSS_STORAGE_KEY}${matchId}`;
    const serialized = localStorage.getItem(key);
    if (!serialized) {
      return null;
    }
    return JSON.parse(serialized) as TeamTossData;
  } catch (error) {
    console.error('Failed to load team & toss:', error);
    return null;
  }
}

export const useTeamTossStore = create<TeamTossStore>()((set, get) => ({
  data: null,
  matchId: null,
  validation: null,

  loadTeamToss: (matchId: string) => {
    let data = loadTeamTossFromStorage(matchId);
    if (!data) {
      data = getDefaultTeamToss(matchId);
      saveTeamTossToStorage(matchId, data);
    }

    const validation = validateTeamToss(data);

    set({
      data,
      matchId,
      validation,
    });

    return true;
  },

  updateTeamName: (teamId: 'teamA' | 'teamB', name: string) => {
    const { data, matchId } = get();
    if (!data || !matchId || !data.system.editable) return;

    const updatedData: TeamTossData = {
      ...data,
      teams: {
        ...data.teams,
        [teamId]: {
          ...data.teams[teamId],
          name: name.trim(),
        },
      },
    };

    saveTeamTossToStorage(matchId, updatedData);
    const validation = validateTeamToss(updatedData);

    set({
      data: updatedData,
      validation,
    });
  },

  addPlayer: (teamId: 'teamA' | 'teamB', player: Player) => {
    const { data, matchId } = get();
    if (!data || !matchId || !data.system.editable) return;

    // Check for duplicate names (case-insensitive)
    const existingPlayer = data.teams[teamId].squad.find(
      p => p.name.toLowerCase() === player.name.toLowerCase()
    );
    if (existingPlayer) {
      console.warn('Player with this name already exists');
      return;
    }

    const updatedData: TeamTossData = {
      ...data,
      teams: {
        ...data.teams,
        [teamId]: {
          ...data.teams[teamId],
          squad: [...data.teams[teamId].squad, player],
        },
      },
    };

    saveTeamTossToStorage(matchId, updatedData);
    const validation = validateTeamToss(updatedData);

    set({
      data: updatedData,
      validation,
    });
  },

  updatePlayer: (teamId: 'teamA' | 'teamB', playerId: string, updates: Partial<Player>) => {
    const { data, matchId } = get();
    if (!data || !matchId || !data.system.editable) return;

    const updatedData: TeamTossData = {
      ...data,
      teams: {
        ...data.teams,
        [teamId]: {
          ...data.teams[teamId],
          squad: data.teams[teamId].squad.map(p =>
            p.id === playerId ? { ...p, ...updates } : p
          ),
        },
      },
    };

    saveTeamTossToStorage(matchId, updatedData);
    const validation = validateTeamToss(updatedData);

    set({
      data: updatedData,
      validation,
    });
  },

  removePlayer: (teamId: 'teamA' | 'teamB', playerId: string) => {
    const { data, matchId } = get();
    if (!data || !matchId || !data.system.editable) return;

    const updatedData: TeamTossData = {
      ...data,
      teams: {
        ...data.teams,
        [teamId]: {
          ...data.teams[teamId],
          squad: data.teams[teamId].squad.filter(p => p.id !== playerId),
          playingXI: data.teams[teamId].playingXI.filter(id => id !== playerId),
        },
      },
    };

    saveTeamTossToStorage(matchId, updatedData);
    const validation = validateTeamToss(updatedData);

    set({
      data: updatedData,
      validation,
    });
  },

  togglePlayingXI: (teamId: 'teamA' | 'teamB', playerId: string) => {
    const { data, matchId } = get();
    if (!data || !matchId || !data.system.editable) return;

    const team = data.teams[teamId];
    const isInPlayingXI = team.playingXI.includes(playerId);

    const updatedData: TeamTossData = {
      ...data,
      teams: {
        ...data.teams,
        [teamId]: {
          ...team,
          playingXI: isInPlayingXI
            ? team.playingXI.filter(id => id !== playerId)
            : [...team.playingXI, playerId],
        },
      },
    };

    saveTeamTossToStorage(matchId, updatedData);
    const validation = validateTeamToss(updatedData);

    set({
      data: updatedData,
      validation,
    });
  },

  setTossWinner: (teamId: string) => {
    const { data, matchId } = get();
    if (!data || !matchId || !data.system.editable) return;

    const updatedData: TeamTossData = {
      ...data,
      toss: {
        winnerTeamId: teamId,
        decision: null, // Reset decision when winner changes
      },
      derived: {
        battingFirstTeamId: null,
        bowlingFirstTeamId: null,
      },
    };

    saveTeamTossToStorage(matchId, updatedData);
    const validation = validateTeamToss(updatedData);

    set({
      data: updatedData,
      validation,
    });
  },

  setTossDecision: (decision: TossDecision) => {
    const { data, matchId } = get();
    if (!data || !matchId || !data.system.editable) return;
    if (!data.toss.winnerTeamId) return;

    // Derive batting and bowling teams
    const derived = deriveTeamsFromToss(
      data.toss.winnerTeamId,
      decision,
      data.teams.teamA.id,
      data.teams.teamB.id
    );

    const updatedData: TeamTossData = {
      ...data,
      toss: {
        ...data.toss,
        decision,
      },
      derived,
    };

    saveTeamTossToStorage(matchId, updatedData);
    const validation = validateTeamToss(updatedData);

    set({
      data: updatedData,
      validation,
    });
  },

  confirmAndGoLive: async () => {
    const { data, matchId } = get();
    if (!data || !matchId || !data.system.editable) return false;

    const validation = validateTeamToss(data);
    if (!validation.isValid) {
      return false;
    }

    const now = new Date().toISOString();
    const lockedData: TeamTossData = {
      ...data,
      system: {
        editable: false,
        confirmedAtUTC: now,
      },
    };

    saveTeamTossToStorage(matchId, lockedData);

    // Update match status to LIVE
    const { useMatchStore } = await import('./matchStore');
    useMatchStore.getState().updateMatchStatus(matchId, 'LIVE');

    set({
      data: lockedData,
    });

    return true;
  },

  validate: () => {
    const { data } = get();
    if (!data) return;

    const validation = validateTeamToss(data);
    set({ validation });
  },
}));
