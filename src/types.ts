export interface Tollgate {
  code: string;
  name: string;
  region: string;
}

export interface TrafficTime {
  startUnitCode: string;
  endUnitCode: string;
  startUnitName: string;
  endUnitName: string;
  time: string;
  timeAvg: string;
  timeMax: string;
  timeMin: string;
  routeId: string;
  routeName: string;
  stdHour: string;
}

export interface TrafficAlert {
  id: string;
  route: string;
  direction: string;
  location: string;
  type: string;
  message: string;
  severity: "CRITICAL" | "WARNING" | "INFO";
  time: string;
}

export interface Cctv {
  id: string;
  name: string;
  route: string;
  km: string;
  lat: number;
  lng: number;
  heading: string;
}

export interface ApiResponse {
  count: number;
  pageNo: number;
  numOfRows: number;
  code: string;
  message: string;
  realTimeTransTimeList: TrafficTime[];
  isSimulated: boolean;
  apiMessage?: string;
  apiStatus?: string;
}
