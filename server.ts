import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// List of major tollgates (영업소)
const tollgates = [
  { code: "101", name: "서울", region: "수도권" },
  { code: "102", name: "동서울", region: "수도권" },
  { code: "103", name: "서서울", region: "수도권" },
  { code: "105", name: "수원", region: "수도권" },
  { code: "113", name: "원주", region: "강원" },
  { code: "132", name: "강릉", region: "강원" },
  { code: "115", name: "대전", region: "충청" },
  { code: "118", name: "전주", region: "전라" },
  { code: "119", name: "광주", region: "전라" },
  { code: "146", name: "목포", region: "전라" },
  { code: "124", name: "대구", region: "경상" },
  { code: "137", name: "울산", region: "경상" },
  { code: "140", name: "부산", region: "경상" }
];

// Approximate distance between tollgates (in km)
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

// Helper to get distance between two points (symmetric)
function getDistance(start: string, end: string): number {
  if (start === end) return 0;
  if (distances[start]?.[end]) return distances[start][end];
  if (distances[end]?.[start]) return distances[end][start];
  
  // Estimate if not directly mapped
  const dStart = distances["101"]?.[start] || 100;
  const dEnd = distances["101"]?.[end] || 100;
  return Math.abs(dStart - dEnd) || 120;
}

// Generate realistic simulated data
function generateSimulatedTraffic(startCode?: string, endCode?: string) {
  const resultList: any[] = [];
  const currentHour = new Date().getHours();
  
  // Traffic multiplier based on hour of the day (rush hours: 8-9, 18-19)
  let trafficMultiplier = 1.0;
  if ((currentHour >= 7 && currentHour <= 9) || (currentHour >= 17 && currentHour <= 19)) {
    trafficMultiplier = 1.45; // peak congestion
  } else if (currentHour >= 23 || currentHour < 5) {
    trafficMultiplier = 0.85; // free flow (night)
  } else if (currentHour >= 11 && currentHour <= 14) {
    trafficMultiplier = 1.15; // mild lunch rush
  }

  const activeStarts = startCode ? tollgates.filter(t => t.code === startCode) : tollgates;
  const activeEnds = endCode ? tollgates.filter(t => t.code === endCode) : tollgates;

  activeStarts.forEach(start => {
    activeEnds.forEach(end => {
      if (start.code === end.code) return;
      
      const distance = getDistance(start.code, end.code);
      if (distance === 0) return;

      // Base free-flow speed (km/h)
      const baseSpeed = 100;
      // Current average speed under traffic
      // We introduce some random noise per pair so it looks like active highway monitoring
      const noise = 1 + (Math.sin(Number(start.code) * Number(end.code) + currentHour) * 0.15);
      const trafficSeverity = Math.min(1.8, Math.max(0.7, trafficMultiplier * noise));
      
      const currentSpeed = Math.round(Math.max(30, Math.min(110, baseSpeed / trafficSeverity)));
      const baseSpeedAvg = Math.round(baseSpeed * 0.95);
      
      // Calculate transit time in minutes
      const timeInMinutes = Math.round((distance / currentSpeed) * 60);
      const timeAvgInMinutes = Math.round((distance / baseSpeedAvg) * 60);
      const timeMinInMinutes = Math.round((distance / 110) * 60);
      const timeMaxInMinutes = Math.round((distance / 45) * 60);

      // Determine route name
      let routeName = "경부고속도로";
      let routeId = "0010";
      if (start.region === "강원" || end.region === "강원") {
        routeName = "영동고속도로";
        routeId = "0500";
      } else if (start.region === "전라" && end.region === "수도권") {
        routeName = "서해안고속도로";
        routeId = "0150";
      } else if (start.region === "전라" && end.region === "경상") {
        routeName = "남해고속도로";
        routeId = "0100";
      } else if (start.region === "충청" && end.region === "경상") {
        routeName = "중부내륙고속도로";
        routeId = "0450";
      }

      // Convert times to standard string formats matching real API
      resultList.push({
        startUnitCode: start.code,
        endUnitCode: end.code,
        startUnitName: start.name,
        endUnitName: end.name,
        time: String(timeInMinutes),
        timeAvg: String(timeAvgInMinutes),
        timeMax: String(timeMaxInMinutes),
        timeMin: String(timeMinInMinutes),
        routeId: routeId,
        routeName: routeName,
        stdHour: `${String(currentHour).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`
      });
    });
  });

  return {
    count: resultList.length,
    pageNo: 1,
    numOfRows: resultList.length,
    code: "SUCCESS",
    message: "인증성공(시뮬레이션)",
    realTimeTransTimeList: resultList,
    isSimulated: true
  };
}

// Generate realistic simulated traffic alerts
function generateSimulatedAlerts() {
  const routes = ["경부선", "영동선", "서해안선", "중부선", "남해선", "수도권제1순환선"];
  const directions = ["서울 방향", "부산 방향", "강릉 방향", "인천 방향", "광주 방향", "일산 방향", "판교 방향"];
  const eventTypes = ["사고", "공사", "낙하물", "정체", "고장차량 대기"];
  const details = [
    { type: "사고", text: "2차로 승용차 관련 추돌사고 처리 중, 정체 3km" },
    { type: "공사", text: "1차로 도로 개량 공사 및 차선 도색 작업 중, 서행" },
    { type: "낙하물", text: "3차로 낙하물 수거 작업으로 일시적 안전 운행 요망" },
    { type: "정체", text: "주말 교통량 증가로 인한 상습 정체 구간 속도 저하" },
    { type: "고장차량 대기", text: "갓길 고장 차량 정차로 주변 서행 운행 주의" }
  ];

  const alerts: any[] = [];
  const count = 4 + Math.floor(Math.random() * 4); // 4-7 alerts

  for (let i = 0; i < count; i++) {
    const route = routes[Math.floor(Math.random() * routes.length)];
    const dir = directions[Math.floor(Math.random() * directions.length)];
    const detailObj = details[Math.floor(Math.random() * details.length)];
    
    // Pick realistic location names based on routes
    let location = "수원IC 부근";
    if (route === "경부선") {
      location = ["안성휴게소 부근", "기흥IC 부근", "신갈분기점", "죽전휴게소 부근", "천안삼거리 휴게소"][i % 5];
    } else if (route === "영동선") {
      location = ["용인휴게소 부근", "마성터널 부근", "덕평휴게소 부근", "여주분기점", "평창IC 부근"][i % 5];
    } else if (route === "서해안선") {
      location = ["서해대교 부근", "행담도휴게소", "목감IC 부근", "비봉IC 부근"][i % 4];
    } else {
      location = ["성남IC 부근", "김포요금소 부근", "구리요금소 부근", "시흥분기점"][i % 4];
    }

    const time = new Date();
    time.setMinutes(time.getMinutes() - Math.floor(Math.random() * 90)); // Alert occurred within last 90 mins

    alerts.push({
      id: `alert-${i + 1}`,
      route,
      direction: dir,
      location,
      type: detailObj.type,
      message: `${route} ${dir} ${location} ${detailObj.text}`,
      severity: detailObj.type === "사고" ? "CRITICAL" : detailObj.type === "공사" ? "WARNING" : "INFO",
      time: `${String(time.getHours()).padStart(2, "0")}:${String(time.getMinutes()).padStart(2, "0")}`
    });
  }

  return alerts;
}

// 1. API: Get tollgates
app.get("/api/tollgates", (req, res) => {
  res.json(tollgates);
});

// 2. API: Get real-time transit times ( Tollgate-to-Tollgate )
app.get("/api/traffic-time", async (req, res) => {
  const startCode = req.query.startCode as string || "";
  const endCode = req.query.endCode as string || "";
  const apiKey = process.env.EX_ROAD_API_KEY;

  if (!apiKey || apiKey === "YOUR_KOREA_EXPRESSWAY_API_KEY" || apiKey.trim() === "") {
    // Return simulated data if no API Key provided
    return res.json(generateSimulatedTraffic(startCode, endCode));
  }

  try {
    // Query actual Korea Expressway Corporation OpenAPI
    // Note: If startCode or endCode are provided, we filter them.
    // If not, we fetch all pairs. The real API endpoint is:
    // http://data.ex.co.kr/openapi/trtm/realTime
    const targetUrl = new URL("http://data.ex.co.kr/openapi/trtm/realTime");
    targetUrl.searchParams.append("key", apiKey);
    targetUrl.searchParams.append("type", "json");
    if (startCode) targetUrl.searchParams.append("iStartUnitCode", startCode);
    if (endCode) targetUrl.searchParams.append("iEndUnitCode", endCode);

    console.log(`Fetching real-time traffic from: ${targetUrl.toString().replace(apiKey, "HIDDEN_KEY")}`);

    const response = await fetch(targetUrl.toString(), {
      headers: {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0"
      },
      // Short timeout to prevent hanging the application if the API key is invalid or external server is down
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      throw new Error(`Korea Expressway API responded with status: ${response.status}`);
    }

    const data: any = await response.json();
    
    // Check if the API returned an authentication error or empty results
    if (data.code === "ERROR" || !data.realTimeTransTimeList || data.realTimeTransTimeList.length === 0) {
      console.warn("API responded with code empty/error. Falling back to simulation.", data);
      const simulated = generateSimulatedTraffic(startCode, endCode);
      return res.json({
        ...simulated,
        apiMessage: data.message || "API 인증 실패 또는 데이터 없음",
        apiStatus: "FALLBACK_USED"
      });
    }

    // Success! Return the real data
    res.json({
      ...data,
      isSimulated: false
    });

  } catch (error: any) {
    console.warn("Notice: Korea Expressway API call falling back to simulation.", error.message);
    const simulated = generateSimulatedTraffic(startCode, endCode);
    res.json({
      ...simulated,
      apiMessage: `API 호출 에러: ${error.message}`,
      apiStatus: "FALLBACK_USED"
    });
  }
});

// 3. API: Get alerts & incidents
app.get("/api/traffic-alerts", (req, res) => {
  res.json(generateSimulatedAlerts());
});

// 4. API: Get CCTV list & mock stream URLs
app.get("/api/cctv", (req, res) => {
  // Return list of highly detailed mock CCTVs with live-render metadata
  const cctvs = [
    { id: "cctv-1", name: "수원IC", route: "경부고속도로", km: "392.2", lat: 37.269, lng: 127.086, heading: "부산 방향" },
    { id: "cctv-2", name: "안성휴게소 부근", route: "경부고속도로", km: "365.1", lat: 37.012, lng: 127.142, heading: "서울 방향" },
    { id: "cctv-3", name: "서해대교 중앙", route: "서해안고속도로", km: "273.5", lat: 36.961, lng: 126.820, heading: "인천 방향" },
    { id: "cctv-4", name: "용인휴게소", route: "영동고속도로", km: "42.0", lat: 37.243, lng: 127.241, heading: "강릉 방향" },
    { id: "cctv-5", name: "여주분기점", route: "영동고속도로", km: "65.3", lat: 37.258, lng: 127.604, heading: "인천 방향" },
    { id: "cctv-6", name: "목감요금소", route: "서해안고속도로", km: "338.1", lat: 37.382, lng: 126.874, heading: "목포 방향" }
  ];
  res.json(cctvs);
});

// Start server setup
async function startServer() {
  // Mount Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware integrated.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static server path configured.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
