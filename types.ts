
export enum Gender {
  MALE = 'Male',
  FEMALE = 'Female'
}

export enum ActivityLevel {
  SEDENTARY = 'Sedentary',
  LIGHTLY_ACTIVE = 'Lightly active',
  MODERATELY_ACTIVE = 'Moderately active',
  VERY_ACTIVE = 'Very active',
  EXTRA_ACTIVE = 'Extra active'
}

export enum UnitSystem {
  METRIC = 'Metric',
  IMPERIAL = 'Imperial'
}

export enum WeightGoal {
  LOSS = 'Weight Loss',
  MAINTENANCE = 'Maintenance',
  GAIN = 'Weight Gain'
}

export enum LossPace {
  SLOW = 'Slow (0.25kg/wk)',
  MODERATE = 'Moderate (0.5kg/wk)',
  AGGRESSIVE = 'Aggressive (0.75kg/wk)'
}

export interface UserData {
  age: number;
  weight: number;
  height: number;
  heightFeet: number;
  heightInches: number;
  gender: Gender;
  activityLevel: ActivityLevel;
  unitSystem: UnitSystem;
  goal: WeightGoal;
  targetWeightLoss: number;
  lossPace: LossPace;
  
  // Roti Specifics
  rotiWeight: number; // grams
  usesGheeOnRoti: boolean;
  currentRotiIntake: number; // qty

  // Other Punjabi Food Intake (Daily)
  currentDalIntake: number; // plates
  currentEggIntake: number; // qty
  currentPaneerIntake: number; // cups (Paneer usually served in smaller portions/cups)
  currentVegIntake: number; // plates
  currentRiceIntake: number; // plates
  currentExtraGheeIntake: number; // tsp
}

export interface CalculationResult {
  bmr: number;
  tdee: number;
}
