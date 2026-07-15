import { useState, useEffect, useRef } from "react";
import { 
  MapPin, 
  AlertTriangle, 
  Compass, 
  Search, 
  RefreshCw, 
  Clock, 
  ArrowLeftRight, 
  Video, 
  Info, 
  Activity, 
  Car, 
  Database, 
  TrendingUp, 
  X, 
  ChevronRight, 
  AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Tollgate, TrafficTime, TrafficAlert, Cctv, ApiResponse } from "./types";

const distances: Record<string, Record<string, number>> = {
  "101": { "105": 25, "115": 140, "118": 220, "119": 290, "124": 280, "137": 350, "140": 390, "146": 340, "113": 110, "132": 220, "102": 20, "103": 15 },
  "102": { "113": 95, "132": 205, "115": 145, "140": 395, "101": 20 },
  "103": { "118": 210, "119": 280, "146": 320, "115": 135, "140": 385, "101": 15 },
  "105": { "115": 115, "140": 365, "119": 265 },
  "113": { "132": 110, "102": 95, "101": 110 },
  "115": { "101": 140, "118": 90, "119": 170, "124": 150, "140": 260 },
  "118": { "115": 90, "119": 95, "146": 150 },
  "119": { "101": 290, "118": 95, "146": 80, "140": 260 },
  "124": { "101": 280, "115": 150, "140": 110, "137": 100 },
  "137": { "124": 100, "140": 60, "101": 350 },
  "140": { "101": 390, "115": 260, "119": 260, "124": 110, "137": 60 }
};

export default function App() {
  // State
  const [tollgates, setTollgates] = useState<Tollgate[]>([]);
  const [startGate, setStartGate] = useState<string>("101"); // Default: Seoul
  const [endGate, setEndGate] = useState<string>("140"); // Default: Busan
  const [viaGate, setViaGate] = useState<string>(""); // Default: no waypoint
  
  const [loading, setLoading] = useState<boolean>(true);
  const [transitTimes, setTransitTimes] = useState<TrafficTime[]>([]);
  const [selectedTransit, setSelectedTransit] = useState<TrafficTime | null>(null);
  const [segment1Transit, setSegment1Transit] = useState<TrafficTime | null>(null);
  const [segment2Transit, setSegment2Transit] = useState<TrafficTime | null>(null);
  const [alerts, setAlerts] = useState<TrafficAlert[]>([]);
  const [cctvs, setCctvs] = useState<Cctv[]>([]);
  const [selectedCctv, setSelectedCctv] = useState<Cctv | null>(null);
  
  const [isSimulated, setIsSimulated] = useState<boolean>(true);
  const [apiMessage, setApiMessage] = useState<string>("");
  const [apiStatus, setApiStatus] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentTime, setCurrentTime] = useState<string>("");

  // Quick route cards data
  const quickRoutes = [
    { start: "101", end: "140", name: "서울 ↔ 부산", routeName: "경부고속도로" },
    { start: "101", end: "119", name: "서울 ↔ 광주", routeName: "경부/호남선" },
    { start: "101", end: "115", name: "서울 ↔ 대전", routeName: "경부고속도로" },
    { start: "101", end: "132", name: "서울 ↔ 강릉", routeName: "영동고속도로" },
    { start: "103", end: "146", name: "서서울 ↔ 목포", routeName: "서해안고속도로" }
  ];

  // Fetch initial data
  useEffect(() => {
    // Clock update
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleString("ko-KR", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch tollgates, alerts, CCTVs
  const fetchInitialStaticData = async () => {
    try {
      // 1. Fetch tollgates
      const resTollgates = await fetch("/api/tollgates");
      if (resTollgates.ok) {
        const data = await resTollgates.json();
        setTollgates(data);
      }

      // 2. Fetch CCTV locations
      const resCctvs = await fetch("/api/cctv");
      if (resCctvs.ok) {
        const data = await resCctvs.json();
        setCctvs(data);
        if (data.length > 0) setSelectedCctv(data[0]);
      }

      // 3. Fetch alerts
      fetchAlerts();
    } catch (e) {
      console.error("Error fetching initial static data", e);
    }
  };

  const fetchAlerts = async () => {
    try {
      const res = await fetch("/api/traffic-alerts");
      if (res.ok) {
        const data = await res.json();
        setAlerts(data);
      }
    } catch (e) {
      console.error("Error fetching alerts", e);
    }
  };

  // Main search function to get traffic transit times
  const fetchTrafficTransitTimes = async (start?: string, end?: string, via?: string) => {
    setLoading(true);
    try {
      const s = start !== undefined ? start : startGate;
      const e = end !== undefined ? end : endGate;
      const v = via !== undefined ? via : viaGate;
      
      if (v) {
        // We have a waypoint! Fetch s -> v AND v -> e in parallel.
        const query1 = new URLSearchParams();
        query1.append("startCode", s);
        query1.append("endCode", v);
        
        const query2 = new URLSearchParams();
        query2.append("startCode", v);
        query2.append("endCode", e);
        
        const [res1, res2] = await Promise.all([
          fetch(`/api/traffic-time?${query1.toString()}`),
          fetch(`/api/traffic-time?${query2.toString()}`)
        ]);
        
        if (res1.ok && res2.ok) {
          const data1: ApiResponse = await res1.json();
          const data2: ApiResponse = await res2.json();
          
          setIsSimulated(data1.isSimulated || data2.isSimulated);
          setApiMessage(data1.apiMessage || data2.apiMessage || "");
          setApiStatus(data1.apiStatus || data2.apiStatus || "");
          
          const list1 = data1.realTimeTransTimeList || [];
          const list2 = data2.realTimeTransTimeList || [];
          
          const match1 = list1.find(t => t.startUnitCode === s && t.endUnitCode === v);
          const match2 = list2.find(t => t.startUnitCode === v && t.endUnitCode === e);
          
          const seg1 = match1 || list1[0] || null;
          const seg2 = match2 || list2[0] || null;
          
          setSegment1Transit(seg1);
          setSegment2Transit(seg2);
          
          if (seg1 && seg2) {
            // Synthesize a composite SelectedTransit
            const composite: TrafficTime = {
              startUnitCode: s,
              endUnitCode: e,
              startUnitName: seg1.startUnitName,
              endUnitName: seg2.endUnitName,
              time: String(parseInt(seg1.time || "0", 10) + parseInt(seg2.time || "0", 10)),
              timeAvg: String(parseInt(seg1.timeAvg || "0", 10) + parseInt(seg2.timeAvg || "0", 10)),
              timeMax: String(parseInt(seg1.timeMax || "0", 10) + parseInt(seg2.timeMax || "0", 10)),
              timeMin: String(parseInt(seg1.timeMin || "0", 10) + parseInt(seg2.timeMin || "0", 10)),
              routeId: `${seg1.routeId || "0"}+${seg2.routeId || "0"}`,
              routeName: `${seg1.routeName || "고속도로"} → ${seg2.routeName || "고속도로"}`,
              stdHour: seg1.stdHour || seg2.stdHour || ""
            };
            setSelectedTransit(composite);
          } else {
            setSelectedTransit(null);
          }
        }
      } else {
        // No waypoint. Normal single segment fetch.
        setSegment1Transit(null);
        setSegment2Transit(null);
        
        const queryParams = new URLSearchParams();
        if (s) queryParams.append("startCode", s);
        if (e) queryParams.append("endCode", e);

        const res = await fetch(`/api/traffic-time?${queryParams.toString()}`);
        if (res.ok) {
          const data: ApiResponse = await res.json();
          setTransitTimes(data.realTimeTransTimeList || []);
          setIsSimulated(data.isSimulated);
          setApiMessage(data.apiMessage || "");
          setApiStatus(data.apiStatus || "");

          // Find match for our specific search
          if (s && e) {
            const match = (data.realTimeTransTimeList || []).find(
              t => t.startUnitCode === s && t.endUnitCode === e
            );
            if (match) {
              setSelectedTransit(match);
            } else if ((data.realTimeTransTimeList || []).length > 0) {
              setSelectedTransit(data.realTimeTransTimeList[0]);
            } else {
              setSelectedTransit(null);
            }
          } else if ((data.realTimeTransTimeList || []).length > 0) {
            setSelectedTransit(data.realTimeTransTimeList[0]);
          }
        }
      }
    } catch (err) {
      console.error("Error fetching transit times", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialStaticData();
    fetchTrafficTransitTimes("101", "140", ""); // Default: Seoul to Busan
  }, []);

  // Swap start and end tollgates
  const handleSwap = () => {
    const temp = startGate;
    setStartGate(endGate);
    setEndGate(temp);
    fetchTrafficTransitTimes(endGate, temp, viaGate);
  };

  const handleStartChange = (code: string) => {
    setStartGate(code);
    fetchTrafficTransitTimes(code, endGate, viaGate);
  };

  const handleEndChange = (code: string) => {
    setEndGate(code);
    fetchTrafficTransitTimes(startGate, code, viaGate);
  };

  const handleViaChange = (code: string) => {
    setViaGate(code);
    fetchTrafficTransitTimes(startGate, endGate, code);
  };

  const handleQuickRouteClick = (start: string, end: string) => {
    setStartGate(start);
    setEndGate(end);
    setViaGate("");
    fetchTrafficTransitTimes(start, end, "");
  };

  // Convert minutes into hours and minutes
  const formatMinutes = (minStr: string) => {
    const totalMin = parseInt(minStr, 10);
    if (isNaN(totalMin)) return "-";
    if (totalMin < 60) return `${totalMin}분`;
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    return `${hrs}시간 ${mins}분`;
  };

  // Calculate speed estimation and congestion level
  const getCongestionLevel = (transit: TrafficTime) => {
    const current = parseInt(transit.time, 10);
    const avg = parseInt(transit.timeAvg, 10);
    if (isNaN(current) || isNaN(avg)) return { label: "정보 없음", color: "text-slate-400", bg: "bg-slate-950/40", border: "border-white/5" };
    
    const ratio = current / avg;
    if (ratio >= 1.3) {
      return { label: "정체 (서행)", color: "text-red-400 font-bold", bg: "bg-red-500/5", border: "border-red-500/20" };
    } else if (ratio >= 1.1) {
      return { label: "지체 (서행)", color: "text-amber-400 font-semibold", bg: "bg-amber-500/5", border: "border-amber-500/20" };
    } else {
      return { label: "원활 (정체없음)", color: "text-emerald-400 font-semibold", bg: "bg-emerald-500/5", border: "border-emerald-500/20" };
    }
  };

  // Get distance estimate
  const getEstimatedDistance = (start: string, end: string): number => {
    const dStart = distances["101"]?.[start] || 0;
    const dEnd = distances["101"]?.[end] || 0;
    if (start === "101") return dEnd;
    if (end === "101") return dStart;
    return Math.abs(dStart - dEnd) || 120;
  };

  const getTotalDistance = () => {
    if (viaGate) {
      return getEstimatedDistance(startGate, viaGate) + getEstimatedDistance(viaGate, endGate);
    }
    return getEstimatedDistance(startGate, endGate);
  };

  // Generate a mock speed km/h based on travel time and estimated distance
  const getEstimatedSpeed = (transit: TrafficTime) => {
    const distance = getEstimatedDistance(transit.startUnitCode, transit.endUnitCode);
    const timeInHours = parseInt(transit.time, 10) / 60;
    if (timeInHours <= 0 || isNaN(timeInHours)) return 95;
    return Math.round(distance / timeInHours);
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-200 font-sans overflow-x-hidden bg-[radial-gradient(circle_at_50%_-20%,rgba(30,41,59,0.5)_0%,transparent_60%)]">
      {/* Upper Accent Bar */}
      <div className="h-1 w-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 opacity-80"></div>

      {/* Main Header Container */}
      <header className="bg-slate-900/40 backdrop-blur-md border-b border-white/5 px-4 py-4 md:px-8 shadow-[0_4px_30px_rgba(0,0,0,0.2)]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-blue-600/10 text-blue-400 rounded-xl flex items-center justify-center border border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.15)]">
              <Compass className="w-5.5 h-5.5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-white md:text-xl">
                  EX KOREA <span className="text-blue-400">TRAFFIC PULSE</span>
                </h1>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[10px] font-bold ${isSimulated ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${isSimulated ? "bg-amber-500 animate-pulse shadow-[0_0_8px_#f59e0b]" : "bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]"}`}></span>
                  {isSimulated ? "시뮬레이션 피드" : "실시간 API 연결됨"}
                </span>
              </div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500 font-bold mt-0.5">
                Real-time Expressway Operations Desk
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-end">
            <div className="bg-slate-950/60 rounded-xl px-4 py-2 border border-white/5 flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-blue-400" />
              <span className="font-mono text-xs text-blue-400 font-bold">
                {currentTime || "시간 정보를 불러오는 중..."}
              </span>
            </div>
            
            <button 
              onClick={() => fetchTrafficTransitTimes()} 
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition text-xs font-semibold flex items-center gap-2 border border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.3)] cursor-pointer active:scale-95"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              새로고침
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Dashboard */}
      <main className="max-w-7xl mx-auto px-4 py-6 md:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Router & Traffic Overview (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          
          {/* 1. ROUTER CONTROL CARD */}
          <section className="bg-slate-900/40 backdrop-blur-md rounded-2xl border border-white/5 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-white/5">
              <Activity className="w-4 h-4 text-blue-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">영업소 소요시간 라우터</h2>
            </div>

            {/* Selector Fields */}
            <div className="grid grid-cols-1 gap-4 relative">
              
              {/* Start Gate Selection */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                  출발 요금소 (Start Tollgate)
                </label>
                <div className="relative">
                  <select 
                    value={startGate}
                    onChange={(e) => handleStartChange(e.target.value)}
                    className="w-full bg-slate-950/80 hover:bg-slate-900/80 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-xs font-semibold text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition cursor-pointer appearance-none"
                  >
                    {tollgates.map((gate) => (
                      <option key={`start-${gate.code}`} value={gate.code} className="bg-slate-950 text-slate-200">
                        {gate.name} 요금소 [{gate.region}]
                      </option>
                    ))}
                  </select>
                  <MapPin className="absolute left-3.5 top-3.5 w-4 h-4 text-blue-400" />
                </div>
              </div>

              {/* Swap Button */}
              <div className="absolute right-6 top-[72px] z-10">
                <button 
                  onClick={handleSwap}
                  className="p-2 bg-slate-900 hover:bg-slate-850 border border-white/10 rounded-full shadow-lg text-slate-300 transition cursor-pointer hover:text-white"
                  title="출발지/목적지 전환"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 rotate-90 md:rotate-0" />
                </button>
              </div>

              {/* End Gate Selection */}
              <div className="mt-2">
                <label className="block text-[11px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                  도착 요금소 (End Tollgate)
                </label>
                <div className="relative">
                  <select 
                    value={endGate}
                    onChange={(e) => handleEndChange(e.target.value)}
                    className="w-full bg-slate-950/80 hover:bg-slate-900/80 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-xs font-semibold text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition cursor-pointer appearance-none"
                  >
                    {tollgates.map((gate) => (
                      <option key={`end-${gate.code}`} value={gate.code} disabled={gate.code === startGate} className="bg-slate-950 text-slate-200">
                        {gate.name} 요금소 [{gate.region}]
                      </option>
                    ))}
                  </select>
                  <MapPin className="absolute left-3.5 top-3.5 w-4 h-4 text-red-400" />
                </div>
              </div>

              {/* Waypoint (Via) Gate Selection */}
              <div className="mt-2">
                <label className="block text-[11px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  경유 요금소 (Waypoint Tollgate - 선택)
                </label>
                <div className="relative">
                  <select 
                    value={viaGate}
                    onChange={(e) => handleViaChange(e.target.value)}
                    className="w-full bg-slate-950/80 hover:bg-slate-900/80 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-xs font-semibold text-slate-200 focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-blue-500 transition cursor-pointer appearance-none"
                  >
                    <option value="" className="bg-slate-950 text-slate-400">경유지 없음 (None)</option>
                    {tollgates.map((gate) => (
                      <option 
                        key={`via-${gate.code}`} 
                        value={gate.code} 
                        disabled={gate.code === startGate || gate.code === endGate} 
                        className="bg-slate-950 text-slate-200"
                      >
                        {gate.name} 요금소 [{gate.region}]
                      </option>
                    ))}
                  </select>
                  <MapPin className="absolute left-3.5 top-3.5 w-4 h-4 text-amber-500" />
                </div>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="mt-5 pt-4 border-t border-white/5">
              <span className="text-[10px] font-bold tracking-widest text-slate-500 uppercase block mb-2.5">
                주요 노선 빠른 조회
              </span>
              <div className="flex flex-col gap-1.5">
                {quickRoutes.map((route, i) => {
                  const isActive = startGate === route.start && endGate === route.end;
                  return (
                    <button
                      key={`quick-${i}`}
                      onClick={() => handleQuickRouteClick(route.start, route.end)}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition text-xs font-semibold border cursor-pointer ${
                        isActive 
                          ? "bg-blue-500/10 border-blue-500/30 text-blue-400 shadow-[0_0_10px_rgba(59,130,246,0.05)]" 
                          : "bg-slate-950/40 hover:bg-slate-900/50 border-white/5 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-blue-400 animate-pulse" : "bg-slate-600"}`}></span>
                        <span>{route.name}</span>
                        <span className="text-[10px] text-slate-500">({route.routeName})</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 opacity-60 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 2. LIVE ROAD ALERTS */}
          <section className="bg-slate-900/40 backdrop-blur-md rounded-2xl border border-white/5 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.3)] flex-1 flex flex-col max-h-[420px]">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/5">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">돌발 / 사고 상황 통보</h2>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] bg-red-500/10 text-red-400 border border-red-500/20 font-mono font-bold">
                {alerts.length}건 상황
              </span>
            </div>

            <div className="overflow-y-auto pr-1 flex-1 flex flex-col gap-2.5">
              {alerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-slate-500">
                  <Activity className="w-8 h-8 opacity-30 mb-2 animate-pulse" />
                  <p className="text-xs">현재 고속도로 돌발 상황이 없습니다.</p>
                </div>
              ) : (
                alerts.map((alert) => (
                  <div 
                    key={alert.id} 
                    className={`p-3 rounded-xl border text-xs leading-relaxed transition ${
                      alert.severity === "CRITICAL" 
                        ? "bg-red-950/20 border-red-500/20 text-slate-300" 
                        : alert.severity === "WARNING" 
                          ? "bg-amber-950/20 border-amber-500/20 text-slate-300" 
                          : "bg-blue-950/20 border-blue-500/20 text-slate-300"
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className={`px-2 py-0.5 rounded font-bold text-[9px] border ${
                        alert.severity === "CRITICAL"
                          ? "bg-red-500/10 border-red-500/20 text-red-400"
                          : alert.severity === "WARNING"
                            ? "bg-amber-500/10 border-amber-500/20 text-amber-400"
                            : "bg-blue-500/10 border-blue-500/20 text-blue-400"
                      }`}>
                        {alert.type}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">{alert.time} 발생</span>
                    </div>
                    <p className="font-semibold text-slate-200 mt-1">{alert.message}</p>
                  </div>
                ))
              )}
            </div>
          </section>

        </div>

        {/* Right Column: Dynamic Traffic Analytics & CCTV (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          
          {/* API WARNING FALLBACK NOTIFICATION */}
          {isSimulated && (
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4 flex gap-3 text-xs text-amber-300 leading-relaxed shadow-lg">
              <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold mb-0.5 text-amber-400">시뮬레이션 모드 활성화 안내</p>
                <p className="text-slate-400 text-[11px] leading-relaxed">
                  한국도로공사 오픈 API 인증키(인증키 등록)가 설정되지 않았거나, 만료되었습니다. 현재 화면에는 가상의 교통 정보와 돌발 데이터를 표출하고 있습니다. 실물 API 조회를 원하시면 서비스 세팅에서 <strong className="font-bold text-amber-400">EX_ROAD_API_KEY</strong> 환경 변수를 등록해 주세요.
                </p>
              </div>
            </div>
          )}

          {/* 3. DYNAMIC TRANSIT ANALYTICS CARD */}
          <section className="bg-slate-900/40 backdrop-blur-md rounded-2xl border border-white/5 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-white/5">
              <div className="flex items-center gap-2">
                <Car className="w-4 h-4 text-blue-400" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">노선별 정밀 정체 분석</h2>
              </div>
              {selectedTransit && (
                <span className="text-[10px] text-slate-500 font-mono font-bold">
                  {selectedTransit.stdHour} 기준 분석됨
                </span>
              )}
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                <RefreshCw className="w-8 h-8 animate-spin text-blue-500 mb-3" />
                <p className="text-xs font-semibold">교통 통계 분석망에서 응답 데이터를 추출하는 중...</p>
              </div>
            ) : selectedTransit ? (
              <div>
                {/* Routing overview header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-slate-950/80 border border-white/10 rounded-xl p-4 mb-5 shadow-inner">
                  <div>
                    <span className="text-[9px] font-bold text-blue-400 tracking-widest block uppercase mb-0.5">
                      {selectedTransit.routeName || "고속도로"}
                    </span>
                    <h3 className="text-sm font-extrabold text-white flex flex-wrap items-center gap-2">
                      <span>{selectedTransit.startUnitName} TG</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-600 inline" />
                      {viaGate && segment1Transit && (
                        <>
                          <span className="text-amber-400 font-bold">{segment1Transit.endUnitName} TG (경유)</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-600 inline" />
                        </>
                      )}
                      <span>{selectedTransit.endUnitName} TG</span>
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-slate-500 uppercase tracking-wider">예상 주행거리:</span>
                    <span className="font-mono text-xs font-bold text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded">
                      {getTotalDistance()} km
                    </span>
                  </div>
                </div>

                {/* Primary Metric Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  
                  {/* Current Real-time Transit */}
                  <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/15 flex flex-col justify-between shadow-[0_0_15px_rgba(59,130,246,0.05)]">
                    <span className="text-[10px] font-bold text-slate-400 tracking-widest flex items-center gap-1.5 uppercase mb-3">
                      <Clock className="w-3.5 h-3.5 text-blue-400" />
                      현재 소요시간
                    </span>
                    <div>
                      <span className="text-2xl font-black text-white tracking-tight drop-shadow-[0_0_10px_rgba(59,130,246,0.3)]">
                        {formatMinutes(selectedTransit.time)}
                      </span>
                    </div>
                  </div>

                  {/* Standard Average Transit */}
                  <div className="p-4 rounded-xl bg-slate-950/40 border border-white/5 flex flex-col justify-between">
                    <span className="text-[10px] font-bold text-slate-400 tracking-widest flex items-center gap-1.5 uppercase mb-3">
                      <TrendingUp className="w-3.5 h-3.5 text-slate-500" />
                      일평균 소요시간
                    </span>
                    <div>
                      <span className="text-xl font-bold text-slate-300">
                        {formatMinutes(selectedTransit.timeAvg)}
                      </span>
                    </div>
                  </div>

                  {/* Status Speed */}
                  <div className={`p-4 rounded-xl border flex flex-col justify-between ${getCongestionLevel(selectedTransit).bg} ${getCongestionLevel(selectedTransit).border}`}>
                    <span className="text-[10px] font-bold text-slate-400 tracking-widest flex items-center gap-1.5 uppercase mb-3">
                      <Database className="w-3.5 h-3.5 text-slate-500" />
                      정체 현황 및 평속
                    </span>
                    <div>
                      <span className={`block text-xs ${getCongestionLevel(selectedTransit).color} mb-0.5`}>
                        {getCongestionLevel(selectedTransit).label}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">
                        평균 {getEstimatedSpeed(selectedTransit)} km/h
                      </span>
                    </div>
                  </div>

                </div>

                {/* Congestion Scale Progress Bar */}
                <div className="bg-slate-950/60 rounded-xl p-4 border border-white/5">
                  <div className="flex justify-between text-[10px] font-bold text-slate-400 mb-2 uppercase tracking-wider">
                    <span>최저 소요시간 (원활)</span>
                    <span>최대 정체 추산</span>
                  </div>
                  <div className="h-2 bg-slate-900 rounded-full overflow-hidden relative border border-white/10">
                    <div className="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-emerald-500 via-amber-500 to-red-500 w-full opacity-30"></div>
                    {/* Marker representing current time */}
                    {(() => {
                      const min = parseInt(selectedTransit.timeMin, 10) || 10;
                      const max = parseInt(selectedTransit.timeMax, 10) || 500;
                      const cur = parseInt(selectedTransit.time, 10) || 100;
                      const percentage = Math.min(95, Math.max(5, ((cur - min) / (max - min)) * 100));
                      return (
                        <div 
                          className="absolute top-0 bottom-0 w-2 bg-white border border-blue-500 rounded-full -ml-1 transition-all duration-1000 shadow-[0_0_8px_#3b82f6]"
                          style={{ left: `${percentage}%` }}
                        ></div>
                      );
                    })()}
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-2">
                    <span>{formatMinutes(selectedTransit.timeMin)}</span>
                    <span>{formatMinutes(selectedTransit.timeMax)}</span>
                  </div>
                </div>

                {/* Waypoint Segment Analysis block */}
                {viaGate && segment1Transit && segment2Transit && (
                  <div className="mt-6 bg-slate-950/40 border border-white/5 rounded-xl p-4">
                    <h4 className="text-xs font-bold text-slate-300 mb-3.5 flex items-center gap-1.5 uppercase tracking-wider">
                      <Compass className="w-3.5 h-3.5 text-amber-500" />
                      경유 구간별 세부 주행 정보
                    </h4>
                    
                    <div className="flex flex-col md:flex-row items-stretch gap-4 relative">
                      
                      {/* Leg 1 */}
                      <div className="flex-1 bg-slate-900/40 rounded-xl p-3 border border-white/5 flex flex-col justify-between hover:border-blue-500/10 transition-all">
                        <div>
                          <div className="flex justify-between items-start mb-2">
                            <span className="px-2 py-0.5 rounded text-[9px] bg-blue-500/10 text-blue-400 border border-blue-500/20 font-bold">1구간 (출발 → 경유)</span>
                            <span className={`text-[10px] ${getCongestionLevel(segment1Transit).color}`}>
                              {getCongestionLevel(segment1Transit).label}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-white mb-1">
                            {segment1Transit.startUnitName} TG → {segment1Transit.endUnitName} TG
                          </div>
                          <span className="text-[10px] text-slate-500 block mb-2">({segment1Transit.routeName || "고속도로"})</span>
                        </div>
                        
                        <div className="flex justify-between items-end border-t border-white/5 pt-2 mt-2">
                          <div>
                            <span className="text-[9px] text-slate-500 uppercase tracking-wider block">평속</span>
                            <span className="text-[11px] text-slate-300 font-mono font-semibold">{getEstimatedSpeed(segment1Transit)} km/h</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[9px] text-slate-500 uppercase tracking-wider block">소요시간</span>
                            <span className="text-xs font-extrabold text-blue-400">{formatMinutes(segment1Transit.time)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Connector arrow (Desktop only) */}
                      <div className="hidden md:flex items-center justify-center shrink-0">
                        <ChevronRight className="w-5 h-5 text-slate-600" />
                      </div>

                      {/* Leg 2 */}
                      <div className="flex-1 bg-slate-900/40 rounded-xl p-3 border border-white/5 flex flex-col justify-between hover:border-amber-500/10 transition-all">
                        <div>
                          <div className="flex justify-between items-start mb-2">
                            <span className="px-2 py-0.5 rounded text-[9px] bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold">2구간 (경유 → 도착)</span>
                            <span className={`text-[10px] ${getCongestionLevel(segment2Transit).color}`}>
                              {getCongestionLevel(segment2Transit).label}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-white mb-1">
                            {segment2Transit.startUnitName} TG → {segment2Transit.endUnitName} TG
                          </div>
                          <span className="text-[10px] text-slate-500 block mb-2">({segment2Transit.routeName || "고속도로"})</span>
                        </div>
                        
                        <div className="flex justify-between items-end border-t border-white/5 pt-2 mt-2">
                          <div>
                            <span className="text-[9px] text-slate-500 uppercase tracking-wider block">평속</span>
                            <span className="text-[11px] text-slate-300 font-mono font-semibold">{getEstimatedSpeed(segment2Transit)} km/h</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[9px] text-slate-500 uppercase tracking-wider block">소요시간</span>
                            <span className="text-xs font-extrabold text-blue-400">{formatMinutes(segment2Transit.time)}</span>
                          </div>
                        </div>
                      </div>

                    </div>
                  </div>
                )}

              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                <AlertTriangle className="w-8 h-8 opacity-30 mb-2" />
                <p className="text-xs">이 구간에 해당하는 소요시간 정보가 존재하지 않습니다.</p>
              </div>
            )}
          </section>

          {/* 4. CCTV SIMULATED STREAM FEED */}
          <section className="bg-slate-900/40 backdrop-blur-md rounded-2xl border border-white/5 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 mb-4 pb-2 border-b border-white/5">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-blue-400" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">현장 실시간 CCTV 모니터링</h2>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
                {cctvs.map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => setSelectedCctv(cam)}
                    className={`px-2.5 py-1 text-[9px] font-bold rounded border transition cursor-pointer ${
                      selectedCctv?.id === cam.id 
                        ? "bg-blue-600 border-blue-600 text-white shadow-[0_0_10px_rgba(59,130,246,0.4)]" 
                        : "bg-slate-950/50 hover:bg-slate-900 border-white/10 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {cam.name}
                  </button>
                ))}
              </div>
            </div>

            {selectedCctv ? (
              <div>
                {/* CCTV Telemetry & Screen Container */}
                <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-white/10 shadow-2xl flex flex-col justify-end aspect-video select-none">
                  
                  {/* CCTV Animated Stream Canvas */}
                  <CctvCanvas 
                    cctv={selectedCctv} 
                    speed={selectedTransit ? getEstimatedSpeed(selectedTransit) : 95} 
                  />

                  {/* Red blinking REC icon */}
                  <div className="absolute top-4 left-4 bg-black/70 backdrop-blur-md px-2.5 py-1 rounded text-white font-mono text-[9px] flex items-center gap-1.5 border border-white/10">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_#ef4444]"></span>
                    <span className="font-bold">LIVE STREAM</span>
                  </div>

                  {/* Screen Overlays */}
                  <div className="absolute top-4 right-4 text-right font-mono text-[8px] text-emerald-400 bg-black/75 backdrop-blur-md p-2 rounded border border-emerald-500/20 leading-normal">
                    <p className="font-extrabold">FEED: OPTIMAL</p>
                    <p>ROUTE: {selectedCctv.route}</p>
                    <p>KM: {selectedCctv.km}</p>
                    <p>LAT: {selectedCctv.lat}</p>
                    <p>LNG: {selectedCctv.lng}</p>
                  </div>

                  {/* Bottom overlay with camera ID and time */}
                  <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/95 via-black/40 to-transparent flex justify-between items-end text-white/90">
                    <div>
                      <span className="text-[9px] font-extrabold text-blue-400 font-mono block mb-0.5">
                        [EX_CCTV_STREAM_FEED_{selectedCctv.id.toUpperCase()}]
                      </span>
                      <h4 className="text-xs font-bold">{selectedCctv.name} ({selectedCctv.heading})</h4>
                    </div>
                    <span className="font-mono text-[9px] text-white/75 bg-black/60 px-2 py-0.5 rounded border border-white/10">
                      {currentTime ? currentTime.split(" ").slice(1).join(" ") : ""}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-2.5 text-[10px] text-slate-400 leading-normal bg-slate-950/40 p-2.5 rounded-lg border border-white/5">
                  <Info className="w-4 h-4 text-blue-400 shrink-0" />
                  <p>
                    CCTV 카메라는 가상 렌더러 기반 애니메이션 피드입니다. 실제 차선 속도({selectedTransit ? getEstimatedSpeed(selectedTransit) : 95} km/h)에 맞추어 실시간 차량 트래픽 흐름 속도가 조정되어 시각화됩니다.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                <Video className="w-10 h-10 opacity-30 mb-2" />
                <p className="text-xs">카메라를 선택해 실시간 노선 상황을 모니터링 하세요.</p>
              </div>
            )}
          </section>

        </div>
      </main>

      <footer className="bg-slate-950 text-slate-500 px-4 py-6 md:px-8 mt-12 border-t border-white/5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-slate-500" />
            <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">
              EX KOREA HIGHWAY TRAFFIC CONTROL PANEL
            </span>
          </div>
          <p className="text-[10px] text-slate-500 text-center md:text-right leading-relaxed">
            본 서비스는 한국도로공사 오픈 API 실시간 노선별 정체 통계 및 소요 시간 데이터 규격을 수용하여 작동합니다.<br />
            Copyright © 2026 Korea Expressway Corporation. All Rights Reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

// Interactive Simulated CCTV canvas rendering cars matching speed
function CctvCanvas({ cctv, speed }: { cctv: Cctv; speed: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    
    // Setup high DPI canvas sizing
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    // Define mock vehicles
    interface Vehicle {
      y: number;
      speed: number;
      length: number;
      width: number;
      color: string;
      lane: number;
      direction: "up" | "down";
    }

    const vehicles: Vehicle[] = [];
    const carColors = ["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#f3f4f6", "#1e293b", "#8b5cf6"];
    
    // Initialize 6 vehicles (3 going up, 3 going down)
    for (let i = 0; i < 6; i++) {
      const direction = i < 3 ? "down" : "up";
      const lane = i % 3; // 3 lanes per direction
      const baseCarSpeed = (speed / 100) * (3 + Math.random() * 2); // adapt to active traffic speed

      vehicles.push({
        y: Math.random() * height,
        speed: direction === "down" ? baseCarSpeed : -baseCarSpeed,
        length: 22 + Math.random() * 10,
        width: 12 + Math.random() * 2,
        color: carColors[Math.floor(Math.random() * carColors.length)],
        lane,
        direction
      });
    }

    // Animation Loop
    const render = () => {
      // Clear with highway-dark-asphalt color
      ctx.fillStyle = "#1e293b"; 
      ctx.fillRect(0, 0, width, height);

      // Draw Highway Lanes & Markings
      const roadWidth = width * 0.65;
      const roadLeft = (width - roadWidth) / 2;
      const roadCenter = width / 2;

      // Draw road background
      ctx.fillStyle = "#0f172a"; // deep road tarmac
      ctx.fillRect(roadLeft, 0, roadWidth, height);

      // Draw yellow median double line
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(roadCenter - 2.5, 0);
      ctx.lineTo(roadCenter - 2.5, height);
      ctx.moveTo(roadCenter + 2.5, 0);
      ctx.lineTo(roadCenter + 2.5, height);
      ctx.stroke();

      // Draw white dashed lane separators
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([12, 18]);
      
      const laneWidth = (roadWidth / 2) / 3;

      // Downward lanes dash
      ctx.beginPath();
      ctx.moveTo(roadCenter - laneWidth, 0);
      ctx.lineTo(roadCenter - laneWidth, height);
      ctx.moveTo(roadCenter - laneWidth * 2, 0);
      ctx.lineTo(roadCenter - laneWidth * 2, height);
      // Upward lanes dash
      ctx.moveTo(roadCenter + laneWidth, 0);
      ctx.lineTo(roadCenter + laneWidth, height);
      ctx.moveTo(roadCenter + laneWidth * 2, 0);
      ctx.lineTo(roadCenter + laneWidth * 2, height);
      ctx.stroke();

      // Reset dash for vehicles drawing
      ctx.setLineDash([]);

      // Draw shoulder lines (solid white)
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(roadLeft, 0);
      ctx.lineTo(roadLeft, height);
      ctx.moveTo(roadLeft + roadWidth, 0);
      ctx.lineTo(roadLeft + roadWidth, height);
      ctx.stroke();

      // Update and Draw Vehicles
      vehicles.forEach(car => {
        // Calculate lane center positions
        let laneOffset = 0;
        if (car.direction === "down") {
          laneOffset = roadCenter - (laneWidth * car.lane + laneWidth / 2);
        } else {
          laneOffset = roadCenter + (laneWidth * car.lane + laneWidth / 2);
        }

        // Draw car body shadow
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.fillRect(laneOffset - car.width / 2 + 1, car.y + 1.5, car.width, car.length);

        // Draw car body
        ctx.fillStyle = car.color;
        ctx.beginPath();
        ctx.roundRect(laneOffset - car.width / 2, car.y, car.width, car.length, 3);
        ctx.fill();

        // Draw windshields / windows
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        if (car.direction === "down") {
          ctx.fillRect(laneOffset - car.width * 0.35, car.y + car.length * 0.15, car.width * 0.7, car.length * 0.18); // front
          ctx.fillRect(laneOffset - car.width * 0.35, car.y + car.length * 0.65, car.width * 0.7, car.length * 0.12); // rear
        } else {
          ctx.fillRect(laneOffset - car.width * 0.35, car.y + car.length * 0.65, car.width * 0.7, car.length * 0.18); // front
          ctx.fillRect(laneOffset - car.width * 0.35, car.y + car.length * 0.15, car.width * 0.7, car.length * 0.12); // rear
        }

        // Draw headlights / taillights
        if (car.direction === "down") {
          ctx.fillStyle = "#fef08a"; // yellow front lights
          ctx.fillRect(laneOffset - car.width * 0.45, car.y, 2, 1.5);
          ctx.fillRect(laneOffset + car.width * 0.45 - 2, car.y, 2, 1.5);
          ctx.fillStyle = "#ef4444"; // red tail lights
          ctx.fillRect(laneOffset - car.width * 0.4, car.y + car.length - 1.5, 2.5, 1.5);
          ctx.fillRect(laneOffset + car.width * 0.4 - 2.5, car.y + car.length - 1.5, 2.5, 1.5);
        } else {
          ctx.fillStyle = "#fef08a"; // yellow front lights
          ctx.fillRect(laneOffset - car.width * 0.45, car.y + car.length - 1.5, 2, 1.5);
          ctx.fillRect(laneOffset + car.width * 0.45 - 2, car.y + car.length - 1.5, 2, 1.5);
          ctx.fillStyle = "#ef4444"; // red tail lights
          ctx.fillRect(laneOffset - car.width * 0.4, car.y, 2.5, 1.5);
          ctx.fillRect(laneOffset + car.width * 0.4 - 2.5, car.y, 2.5, 1.5);
        }

        // Update Position
        // Recalculate dynamic speed factor in case the route traffic speed changed
        const speedScale = (speed / 100) * (2.8 + Math.random() * 0.8);
        car.speed = car.direction === "down" ? speedScale : -speedScale;
        car.y += car.speed;

        // Reset if off screen
        if (car.direction === "down" && car.y > height) {
          car.y = -car.length - 10;
          car.color = carColors[Math.floor(Math.random() * carColors.length)];
        } else if (car.direction === "up" && car.y < -car.length) {
          car.y = height + 10;
          car.color = carColors[Math.floor(Math.random() * carColors.length)];
        }
      });

      // Draw scanning horizontal lines overlay (classic CCTV look)
      ctx.fillStyle = "rgba(255, 255, 255, 0.015)";
      for (let y = 0; y < height; y += 4) {
        ctx.fillRect(0, y, width, 1.5);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [cctv, speed]);

  return (
    <canvas 
      ref={canvasRef} 
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}
