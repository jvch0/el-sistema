// Generación del quest diario escalado por nivel y adaptado por clase.

import { CLASS_EXERCISES, EXERCISES } from './data.js';

export function exercisesForClass(classId) {
  return CLASS_EXERCISES[classId] || EXERCISES;
}

export function scaledTarget(exercise, level) {
  const factor = 1 + 0.12 * Math.max(0, level - 1);

  if (exercise.decimals) {
    return Math.max(exercise.min, Math.round(exercise.baseTarget * factor * 10) / 10);
  }

  const raw = exercise.baseTarget * factor;
  return Math.max(exercise.min, Math.round(raw / exercise.step) * exercise.step);
}

export function generateQuest(player, date) {
  const pool = exercisesForClass(player?.class);
  const tasks = pool.map((exercise) => {
    const target = scaledTarget(exercise, player.level);
    const xp = Math.max(5, Math.round(exercise.baseXp * (target / exercise.baseTarget)));

    return {
      id: exercise.id,
      name: exercise.name,
      unit: exercise.unit,
      target,
      xp,
      statMap: { ...exercise.statMap },
      done: false,
    };
  });

  return {
    date,
    status: 'active',
    tasks,
    totalXp: tasks.reduce((sum, task) => sum + task.xp, 0),
    createdAt: Date.now(),
    completedAt: null,
    failedAt: null,
  };
}

export function questDoneCount(quest) {
  return quest ? quest.tasks.filter((task) => task.done).length : 0;
}

export function questAllDone(quest) {
  return !!quest && quest.tasks.length > 0 && quest.tasks.every((task) => task.done);
}
