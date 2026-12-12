import heroButchery from '../assets/images/hero_butchery_showcase_1796986090250.jpg';
import beefCuts from '../assets/images/category_beef_cuts_1796986090607.jpg';
import goatMeat from '../assets/images/category_goat_meat_1796986090750.jpg';
import freshChicken from '../assets/images/category_fresh_chicken_1796986090645.jpg';
import porkCuts from '../assets/images/category_pork_cuts_1796986092534.jpg';
import serveHouseholds from '../assets/images/serve_households_family_1796989645744.jpg';
import serveHotels from '../assets/images/serve_hotels_chef_1796989647065.jpg';
import serveSupermarkets from '../assets/images/serve_supermarkets_counter_1796989646485.jpg';
import type { ImageKey } from '../types';

export const SITE_IMAGES = {
  hero: heroButchery,
  categories: {
    beef: beefCuts,
    goat: goatMeat,
    chicken: freshChicken,
    pork: porkCuts,
  } as Record<ImageKey, string>,
  serve: {
    households: serveHouseholds,
    hotels: serveHotels,
    supermarkets: serveSupermarkets,
  },
} as const;
