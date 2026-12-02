export interface RouteStop {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
}

export interface TodayRoute {
  /** Mexico City day the route belongs to; yesterday's route starts empty. */
  day: string;
  stops: RouteStop[];
}
