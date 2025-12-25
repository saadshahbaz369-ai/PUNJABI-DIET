
import { ActivityLevel } from './types';

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  [ActivityLevel.SEDENTARY]: 1.2,
  [ActivityLevel.LIGHTLY_ACTIVE]: 1.375,
  [ActivityLevel.MODERATELY_ACTIVE]: 1.55,
  [ActivityLevel.VERY_ACTIVE]: 1.725,
  [ActivityLevel.EXTRA_ACTIVE]: 1.9,
};

export const PUNJABI_FOOD_CALORIES = {
  ROTI_BASE_KCAL_PER_G: 3.4,
  DAL_KCAL_PER_PLATE: 200,
  PANEER_CURRY_KCAL_PER_CUP: 300,
  MIXED_VEG_KCAL_PER_PLATE: 150,
  EGG_KCAL_PER_QTY: 70,
  RICE_KCAL_PER_PLATE: 200,
  GHEE_KCAL_PER_TSP: 45
};
