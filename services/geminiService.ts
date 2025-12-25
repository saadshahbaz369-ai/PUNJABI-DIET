
import { GoogleGenAI } from "@google/genai";
import { UserData, CalculationResult, WeightGoal, LossPace } from "../types";
import { PUNJABI_FOOD_CALORIES } from "../constants";

export const getAIHealthInsights = async (userData: UserData, results: CalculationResult) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  
  const heightDisplay = userData.unitSystem === 'Metric' 
    ? `${userData.height} cm` 
    : `${userData.heightFeet}' ${userData.heightInches}"`;

  let weightKg = userData.weight;
  let heightM = userData.height / 100;
  if (userData.unitSystem === 'Imperial') {
    weightKg = userData.weight * 0.453592;
    heightM = ((userData.heightFeet * 12) + userData.heightInches) * 0.0254;
  }
  const bmi = weightKg / (heightM * heightM);
  let bmiCategory = "Normal";
  if (bmi < 18.5) bmiCategory = "Underweight";
  else if (bmi >= 25 && bmi < 30) bmiCategory = "Overweight";
  else if (bmi >= 30) bmiCategory = "Obese";

  let calorieAdjustment = 0;
  if (userData.goal === WeightGoal.LOSS) {
    if (userData.lossPace === LossPace.SLOW) calorieAdjustment = -250;
    else if (userData.lossPace === LossPace.MODERATE) calorieAdjustment = -500;
    else if (userData.lossPace === LossPace.AGGRESSIVE) calorieAdjustment = -750;
  } else if (userData.goal === WeightGoal.GAIN) {
    calorieAdjustment = 500;
  }
  
  const targetCalories = Math.round(results.tdee + calorieAdjustment);

  const prompt = `
    You are a specialized nutritionist focused on traditional Punjabi cuisine. 
    Analyze this profile for a "Personalized Punjabi Plate Audit":
    - Profile: Age ${userData.age}, ${userData.gender}, BMI ${bmi.toFixed(1)} (${bmiCategory})
    - Goal: ${userData.goal} (${userData.targetWeightLoss} target)
    - Metabolic Target: ${targetCalories} kcal/day

    Current Reported Daily Intake:
    - Rotis: ${userData.currentRotiIntake} (at ${userData.rotiWeight}g each)
    - Dal: ${userData.currentDalIntake} plates
    - Paneer: ${userData.currentPaneerIntake} cups
    - Mixed Veg: ${userData.currentVegIntake} plates
    - Eggs: ${userData.currentEggIntake}
    - Rice: ${userData.currentRiceIntake} plates
    - Extra Ghee: ${userData.currentExtraGheeIntake} tsp

    Please provide:
    1. A strategic audit of their current Punjabi diet based on their target of ${targetCalories} kcal.
    2. Specific portion adjustments for Roti, Dal, and Paneer to reach their ${userData.goal}.
    3. Advice on traditional cooking methods (e.g., reducing "Tarka" oil, or using hung curd instead of malai).
    4. A "Ideal Punjabi Plate" structure for Breakfast, Lunch, and Dinner.

    Format with clean Markdown headers and encouraging, culturally relevant language.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Assalam-o-Alaikum/Sat Sri Akal! Unable to generate your Punjabi diet audit right now.";
  }
};
