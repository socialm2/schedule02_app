"use strict";

const SHIFT_CLASS = {D:"sd", E:"se", N:"sn", NK:"sk", prn:"sp", "8A":"sa", "9A":"sa9", "10A":"sa10",
                     "연차":"sy", OFF:"so", "S/":"ssl", "TW":"stw", "군":"smi", "T":"st",
                     "조":"sjo", "경":"sgyeong", "공":"sgong", "병":"sbyeong", "휴":"shyu", "승":"sseung",
                     "연1":"sy1", "연2":"sy2", "연3":"sy3", "연4":"sy4"};
const SHIFT_TEXT = {OFF:"·", "연차":"연", prn:"p"};
const ALL_SHIFTS = ["D","E","N","NK","prn","8A","9A","10A","T","TW","OFF","연차","연1","연2","연3","연4",
                    "S/","조","경","공","병","휴","승","군"];
// 누구에게나 고를 수 있는 휴가·교육 계열.
const REST_PICK = ["OFF", "연차", "연1", "연2", "연3", "연4", "S/", "군", "TW", "T",
                   "조", "경", "공", "병", "휴", "승"];
// 파트장에게만 막는 것 — 근무 다섯 가지뿐이고 나머지는 다 고를 수 있다.
// 막는 이유는 인원 계산이다: 최소인력·레벨 통계는 파트장을 빼고 세므로(computeDailyDutyRows),
// 파트장에게 D를 주면 그날 사람이 하나 더 있는 것처럼 보이는데 어느 숫자에도 안 잡힌다.
// NK도 같이 막는다 — 야간전담이라 이 앱은 어디서나 NK를 N으로 센다(COUNT_KEY).
// API(pyodide-app/py/bridge.py의 _PARTJANG_BLOCKED_SHIFTS)도 같은 다섯으로
// 한 번 더 막는다 — 화면에만 있는 잠금은 잠금이 아니다.
const PARTJANG_BLOCK = ["D", "E", "N", "NK", "prn"];

// '지정'은 근무유형이 아니라 "그날 지정 가능자가 몇 명 근무해야 하는가"다. 가능근무 칸에
// '지정'을 적은 사람이 그날 D·E·N·prn 중 무엇이든 서면 1명으로 세진다(엔진이 따로 고르지
// 않는다). 0이면 지정을 쓰지 않는 병동이라 규칙이 통째로 지나간다.
const MIN_STAFF_ROWS = [["D","D"],["E","E"],["N","N"],["prn","prn"],["지정","지정"]];
const MIN_STAFF_COLS = [["weekday","평일"],["saturday","토요일"],["sunday_holiday","공휴일"]];
// prn 시간 구성에 쓸 수 있는 코드(엔진 models.PRN_MIX_CODES와 같다 — test_pyodide_sync가 대조).
const PRN_MIX_CODES = ["8A", "9A", "10A"];
const MIN_STAFF_DOWS = [["0","월"],["1","화"],["2","수"],["3","목"],["4","금"]];

// 한국 공휴일(관공서의 공휴일에 관한 규정 기준) — 확인된 연도만 정확한 음력 명절 포함,
// 그 외 연도는 고정일 공휴일만 기본 반영하고 나머지는 캘린더에서 직접 클릭해 조정.
const KR_HOLIDAYS = {
  2025: {
    holidays: [
      "2025-01-01", "2025-01-27", "2025-01-28", "2025-01-29", "2025-01-30",
      "2025-03-01", "2025-05-05", "2025-06-03", "2025-06-06", "2025-08-15",
      "2025-10-03", "2025-10-05", "2025-10-06", "2025-10-07", "2025-10-09",
      "2025-12-25",
    ],
    substitutes: ["2025-03-03", "2025-05-06", "2025-10-08"],
  },
  2026: {
    holidays: [
      "2026-01-01", "2026-02-16", "2026-02-17", "2026-02-18", "2026-03-01",
      "2026-05-01", "2026-05-05", "2026-05-24", "2026-06-03", "2026-06-06",
      "2026-07-17", "2026-08-15", "2026-09-24", "2026-09-25", "2026-09-26",
      "2026-10-03", "2026-10-09", "2026-12-25",
    ],
    substitutes: ["2026-03-02", "2026-05-25", "2026-08-17", "2026-10-05"],
  },
  2027: {
    holidays: [
      "2027-01-01", "2027-02-06", "2027-02-07", "2027-02-08", "2027-03-01",
      "2027-05-01", "2027-05-05", "2027-05-13", "2027-06-06", "2027-07-17",
      "2027-08-15", "2027-09-14", "2027-09-15", "2027-09-16", "2027-10-03",
      "2027-10-09", "2027-12-25",
    ],
    substitutes: [
      "2027-02-09", "2027-05-03", "2027-07-19", "2027-08-16", "2027-10-04",
      "2027-10-11", "2027-12-27",
    ],
  },
  2028: {
    holidays: [
      "2028-01-01", "2028-01-26", "2028-01-27", "2028-01-28", "2028-03-01",
      "2028-04-12", "2028-05-01", "2028-05-02", "2028-05-05", "2028-06-06",
      "2028-07-17", "2028-08-15", "2028-10-02", "2028-10-03", "2028-10-04",
      "2028-10-09", "2028-12-25",
    ],
    substitutes: ["2028-10-05"],
  },
  2029: {
    holidays: [
      "2029-01-01", "2029-02-12", "2029-02-13", "2029-02-14", "2029-03-01",
      "2029-05-01", "2029-05-05", "2029-05-20", "2029-06-06", "2029-07-17",
      "2029-08-15", "2029-09-21", "2029-09-22", "2029-09-23", "2029-10-03",
      "2029-10-09", "2029-12-25",
    ],
    substitutes: ["2029-05-07", "2029-05-21", "2029-09-24"],
  },
  2030: {
    holidays: [
      "2030-01-01", "2030-02-02", "2030-02-03", "2030-02-04", "2030-03-01",
      "2030-04-03", "2030-05-01", "2030-05-05", "2030-05-09", "2030-06-06",
      "2030-06-12", "2030-07-17", "2030-08-15", "2030-09-11", "2030-09-12",
      "2030-09-13", "2030-10-03", "2030-10-09", "2030-12-25",
    ],
    substitutes: ["2030-02-05", "2030-05-06"],
  },
  2031: {
    holidays: [
      "2031-01-01", "2031-01-22", "2031-01-23", "2031-01-24", "2031-03-01",
      "2031-05-01", "2031-05-05", "2031-05-28", "2031-06-06", "2031-07-17",
      "2031-08-15", "2031-09-30", "2031-10-01", "2031-10-02", "2031-10-03",
      "2031-10-09", "2031-12-25",
    ],
    substitutes: ["2031-03-03"],
  },
  2032: {
    holidays: [
      "2032-01-01", "2032-02-10", "2032-02-11", "2032-02-12", "2032-03-01",
      "2032-04-14", "2032-05-01", "2032-05-05", "2032-05-16", "2032-06-06",
      "2032-07-17", "2032-08-15", "2032-09-18", "2032-09-19", "2032-09-20",
      "2032-10-03", "2032-10-09", "2032-12-25",
    ],
    substitutes: [
      "2032-05-03", "2032-05-17", "2032-07-19", "2032-08-16", "2032-09-21",
      "2032-10-04", "2032-10-11", "2032-12-27",
    ],
  },
  2033: {
    holidays: [
      "2033-01-01", "2033-01-30", "2033-01-31", "2033-02-01", "2033-03-01",
      "2033-05-01", "2033-05-05", "2033-05-06", "2033-06-06", "2033-07-17",
      "2033-08-15", "2033-09-07", "2033-09-08", "2033-09-09", "2033-10-03",
      "2033-10-09", "2033-12-25",
    ],
    substitutes: ["2033-02-02", "2033-05-02", "2033-07-18", "2033-10-10", "2033-12-26"],
  },
  2034: {
    holidays: [
      "2034-01-01", "2034-02-18", "2034-02-19", "2034-02-20", "2034-03-01",
      "2034-05-01", "2034-05-05", "2034-05-25", "2034-06-06", "2034-06-14",
      "2034-07-17", "2034-08-15", "2034-09-26", "2034-09-27", "2034-09-28",
      "2034-10-03", "2034-10-09", "2034-12-25",
    ],
    substitutes: ["2034-02-21"],
  },
  2035: {
    holidays: [
      "2035-01-01", "2035-02-07", "2035-02-08", "2035-02-09", "2035-03-01",
      "2035-04-04", "2035-05-01", "2035-05-05", "2035-05-15", "2035-06-06",
      "2035-07-17", "2035-08-15", "2035-09-15", "2035-09-16", "2035-09-17",
      "2035-10-03", "2035-10-09", "2035-12-25",
    ],
    substitutes: ["2035-05-07", "2035-09-18"],
  },
  2036: {
    holidays: [
      "2036-01-01", "2036-01-27", "2036-01-28", "2036-01-29", "2036-03-01",
      "2036-04-09", "2036-05-01", "2036-05-03", "2036-05-05", "2036-06-06",
      "2036-07-17", "2036-08-15", "2036-10-03", "2036-10-04", "2036-10-05",
      "2036-10-09", "2036-12-25",
    ],
    substitutes: ["2036-01-30", "2036-03-03", "2036-05-06", "2036-10-06", "2036-10-07"],
  },
  2037: {
    holidays: [
      "2037-01-01", "2037-02-14", "2037-02-15", "2037-02-16", "2037-03-01",
      "2037-05-01", "2037-05-05", "2037-05-22", "2037-06-06", "2037-07-17",
      "2037-08-15", "2037-09-23", "2037-09-24", "2037-09-25", "2037-10-03",
      "2037-10-09", "2037-12-25",
    ],
    substitutes: ["2037-02-17", "2037-03-02", "2037-08-17", "2037-10-05"],
  },
  2038: {
    holidays: [
      "2038-01-01", "2038-02-03", "2038-02-04", "2038-02-05", "2038-03-01",
      "2038-05-01", "2038-05-05", "2038-05-11", "2038-06-02", "2038-06-06",
      "2038-07-17", "2038-08-15", "2038-09-12", "2038-09-13", "2038-09-14",
      "2038-10-03", "2038-10-09", "2038-12-25",
    ],
    substitutes: [
      "2038-05-03", "2038-07-19", "2038-08-16", "2038-09-15", "2038-10-04",
      "2038-10-11", "2038-12-27",
    ],
  },
  2039: {
    holidays: [
      "2039-01-01", "2039-01-23", "2039-01-24", "2039-01-25", "2039-03-01",
      "2039-04-30", "2039-05-01", "2039-05-05", "2039-06-06", "2039-07-17",
      "2039-08-15", "2039-10-01", "2039-10-02", "2039-10-03", "2039-10-09",
      "2039-12-25",
    ],
    substitutes: [
      "2039-01-26", "2039-05-02", "2039-05-03", "2039-07-18", "2039-10-04",
      "2039-10-05", "2039-10-10", "2039-12-26",
    ],
  },
  2040: {
    holidays: [
      "2040-01-01", "2040-02-11", "2040-02-12", "2040-02-13", "2040-03-01",
      "2040-04-04", "2040-04-11", "2040-05-01", "2040-05-05", "2040-05-18",
      "2040-06-06", "2040-07-17", "2040-08-15", "2040-09-20", "2040-09-21",
      "2040-09-22", "2040-10-03", "2040-10-09", "2040-12-25",
    ],
    substitutes: ["2040-02-14", "2040-05-07"],
  },
};
// 신정·삼일절·노동절·어린이날·현충일·제헌절·광복절·개천절·한글날·성탄절
// (음력 명절·부처님오신날 제외 고정일)
const FIXED_HOLIDAYS_MMDD = ["01-01", "03-01", "05-05", "06-06", "08-15", "10-03", "10-09", "12-25"];
// 노동절(5/1)·제헌절(7/17)은 2026년 개정으로 관공서 공휴일이 됐다. 시행 전 연도에 소급하면
// 지난달 근무표의 휴일수가 실제와 달라지므로 시행연도 이후에만 붙인다.
const NEW_2026_HOLIDAYS_MMDD = ["05-01", "07-17"];

function seedHolidaysForYear(year) {
  const data = KR_HOLIDAYS[year];
  if (data) {
    formHolidays = [...data.holidays];
    formSubHolidays = [...data.substitutes];
  } else {
    const mmdds = year >= 2026
      ? FIXED_HOLIDAYS_MMDD.concat(NEW_2026_HOLIDAYS_MMDD)
      : FIXED_HOLIDAYS_MMDD;
    formHolidays = mmdds.map(mmdd => `${year}-${mmdd}`).sort();
    formSubHolidays = [];
  }
}

let ST = null;       // 생성 후 서버 상태 캐시
let attemptTableExpanded = false;   // 점수표 '나머지 시드 보기' 상태 — 다시 그려도 유지
let lastConfigWarning = null;  // set_config가 돌려준 경고(예: 연간근무표 이월 불일치) — 출력화면에 계속 보여줌
// set_config가 돌려준 인력 압박 진단(엔진의 staffing_pressure). 생성 대기화면과
// 출력화면에 함께 쓴다. 안내 문구는 엔진이 만든 것을 그대로 쓴다 — 화면이 두 벌이라
// 여기서 문구를 조립하면 언젠가 한쪽만 고쳐져 같은 상황에 다른 안내가 나간다.
let lastStaffing = null;
// 수정 보조(D-1·D-2). FRAGILE: 지금 회차의 취약 칸 지도({round, total, fixed, row_fixed,
// swap_only, cells}) — 생성·재생성 뒤 Worker에 따로 요청해 채운다(40명 병동에서 수 초).
// SWAP: 마지막 맞교환 탐색 결과 — 오른쪽 패널에 상대 목록으로 그린다.
let FRAGILE = null;
let SWAP = null;
let picker = null;
// 지금 고르는 중인 칸. 피커는 칸에서 떨어진 자리에 뜨는데다 칸 하나가 26px밖에 안 돼서,
// 옆 칸을 눌러도 피커가 거의 안 움직인다 — 칸 자체에 표시가 없으면 어느 칸을 눌렀는지
// 알 수가 없다("눌렀는데 반응이 없나?" → 같은 자리를 두 번 누르게 된다).
let pickerCell = null;
let formStaff = [];      // [{id, role, level, allowed:[...], flags:[...]}]
// 인원 명단을 어디서 받았는지 — 입력①(원티드표)는 '이번 달 명단(미래)', 입력②(연간근무표)은
// '지난달 실적(과거)'이라 성격이 다르다. 입력①이 이미 명단을 준 뒤에 입력②를 올려도
// 명단을 덮어쓰면 안 되고(전입자가 조용히 사라진다), 둘의 차이로 전입·전출을 판정한다.
// 파일마다 읽은 명단을 따로 보관하고, 실제로 쓸 명단은 항상 recomputeStaff() 한 곳에서
// 정한다. 예전에는 파일마다 formStaff를 직접 덮어써서, 업로드·재업로드·반영 해제 순서에
// 따라 "화면 설명과 실제 명단이 다른" 상태가 생겼다 — 예를 들어 입력① 반영을 해제해도
// 명단은 그대로 남는 식이었다.
// 예제 값(샘플 병동 명단 · 예제 신청 · 샘플 B팀)은 **올린 파일이 하나도 없을 때만** 쓴다 — 쓰는 중인지는 sampleOn() 한 곳이 정한다.
// 2026-11-24에 뺐다가("기본적으로 입력되어 있는 파일 입력1,2 빼놔. 파일 입력해야 돌아가게") 하루 만에 되살렸다(사용자 2026-11-25:
// "입력 1,2에 샘플값 다시 넣어줘. 생성 누르면 뭐라도 나오게. '예제값이 들어 있고 본인 파일 넣어야 합니다'라는 안내 문구는 떠 있게") —
// 병원 PC에서는 문서보안이 암호화한 엑셀이 올라가지 않아, 파일 없이는 아무것도 볼 수 없었다. 11-24 이전과 다른 점 둘:
//  ① 파일을 하나라도 올리면(입력①이든 ②든) 예제 값은 통째로 빠진다. 예전에는 입력②만 올린 병동에 샘플 명단·샘플 B팀이 섞여
//     '이름40'·'이름41'이 출력에 실려 나갔다.
//  ② 예제 값이라는 안내가 입력 화면(입력①·② 단추 아래 줄)과 결과 화면(표 위 파일 줄 아래)에 떠 있다 — 뺐던 이유가 "남의 병동 표가 우리
//     표인 것처럼 나온다"였다. 올린 파일이 반려된 채로는 생성이 막히는 것(unresolvedUploadErrors)도 그대로다.
let staffOfSample = [];  // 샘플 병동 명단 — 올린 파일이 없을 때의 예제 값이자 양식(다운로드)의 예시
let sampleTeamB = [];    // 샘플 병동 B팀 — 위와 같이 쓴다
let sampleRequestsRaw = [];   // 예제 신청(/api/sample_requests) — 받은 달 그대로의 원본
let sampleYM = null;          // 그 원본의 연월 {year, month}
let tableFromSample = false;  // 지금 결과 화면의 표가 예제 값으로 만든 것인가(runGenerate가 적는다) — 표 위에 그렇다고 적어 둔다
let staffOfVoc = [];     // 관리자 모드에서 연 문의의 명단(그 사람 화면의 값) — 관리자 모드에서만 채워진다
let staffOfWanted = [];  // 입력① 원티드표에서 읽은 명단 — 이번 달 명단의 최종 기준
let staffOfAnnual = [];  // 입력② 연간근무표에서 읽은 명단(지난달 실적)
let staffFromWanted = false;   // 입력①이 명단을 채웠는가 (recomputeStaff가 갱신하는 파생값)
let prevRosterNames = [];      // 입력②(지난달)의 인원 이름들 — 대조용
// 입력② 비고에 '전입'이라 적혀 전 병동 근무기록을 가져온 사람들 — 이 사람들은 입력②에
// 행이 있으므로 명단 차집합으로는 안 잡힌다(대조 화면에서 따로 구분해 보여줘야 함).
let transferredInNames = [];
// 입력①(원티드표)의 '전입'·'전입일' 칸 — 입력②가 OCS 지난달 근무표로 들어오면 그
// 파일에는 전입 칸이 없어서, 여기가 전입 정보의 유일한 출처가 된다.
let wantedTransferredIn = [];
let wantedTransferInDates = {};
// 마지막으로 성공한 입력① 업로드가 어느 달 파일이었는지 — 새 파일이 반려됐을 때
// "그래서 지금 무엇이 쓰이고 있는가"를 화면에 그대로 적어주기 위한 꼬리표.
let wantedActiveTag = "";
// 마지막으로 성공한 입력①의 연월 — 화면 연월과 다르면 신청이 전부 다른 달 날짜가 된다.
let wantedYM = null;     // {year, month} 또는 null
let wantedSource = null; // "file"(입력① 업로드) | "sample"(예제 값의 예제 신청 — 올린 파일이 없을 때만) | null
// 입력①에서 읽은 신청·전입일을 파일의 연월 그대로 둔 원본. 실제로 쓰는 formRequests·
// wantedTransferInDates는 화면 연월에 맞춰 날짜를 다시 매긴 것이다(아래 rebaseWantedToScreen).
let wantedRequestsRaw = [];
let wantedTransferInDatesRaw = {};
let wantedDropped = [];   // 화면 달에 없는 날짜(예: 31일)라 뺀 신청 ["홍길동 31일 OFF", ...]
let formRequests = [];   // [{staff_id, date, type, priority}]
let formCarryover = [];  // [{staff_id, last_shift_type, consecutive_work_days, night_block_remaining_off, trailing_night_count}]
let formHolidays = [];      // ["YYYY-MM-DD", ...] 공휴일
let formSubHolidays = [];   // ["YYYY-MM-DD", ...] 대체공휴일
// 근무인력 "평일"을 요일별(월~금)로 따로 지정하는 중인지 — 병동 사정상 특정 요일만
// 근무인력이 다른 경우를 위한 선택 기능. 펼치면 5칸 각각 입력, 접으면 다시 공통값
// 하나로 돌아간다(그 시점의 월요일 값을 대표값으로 남김 — 접은 뒤엔 요일별 차이는
// 사라지는 게 자연스러운 동작이라 별도로 살려두지 않는다).
let minStaffWeekdayExpanded = false;

const $ = (sel) => document.querySelector(sel);
const gridPane = $("#gridPane");
const gridContent = $("#gridContent");
const sidePane = $("#sidePane");
const toast = $("#toast");

let _toastHideTimer = null;
// 여러 줄짜리 긴 메시지는 토스트에서 요약한다 — 폰에서 토스트가 화면 반을 덮어 버튼과
// 안내문을 가렸다(2026-10-31 검토 P12). 긴 원문은 어차피 업로드 칸 아래·생성 버튼 아래에
// 그대로 남는다(showUploadError·showGenError). 토스트는 "무슨 일이 있었다"만 알리면 된다.
function summarizeToast(msg) {
  const lines = String(msg).split("\n").map(s => s.trim()).filter(Boolean);
  if (lines.length > 2) return lines.slice(0, 2).join("\n") + `\n… 외 ${lines.length - 2}줄 — 자세한 내용은 화면 안내`;
  const text = lines.join("\n");
  return text.length > 220 ? text.slice(0, 200) + "… (자세한 내용은 화면 안내)" : text;
}
// 문의 파일에 같이 담을 '화면에 떴던 알림' — 최근 것만. 파트장이 "뭐라고 떴는데 사라졌어요"라고 할 때 그 글이다.
const VOC_TOASTS = [], VOC_JS_ERRORS = [];
function vocRemember(list, item, max) { list.push(item); if (list.length > max) list.shift(); }
window.addEventListener("error", (e) => vocRemember(VOC_JS_ERRORS, `${e.message} @ ${(e.filename || "").split("/").pop()}:${e.lineno}`, 20));
window.addEventListener("unhandledrejection", (e) => vocRemember(VOC_JS_ERRORS, "promise: " + ((e.reason && e.reason.message) || e.reason), 20));
function showToast(msg, isErr) {
  vocRemember(VOC_TOASTS, { at: new Date().toTimeString().slice(0, 8), msg: String(msg).slice(0, 600), err: !!isErr }, 30);
  toast.textContent = summarizeToast(msg);
  toast.className = "toast show" + (isErr ? " err" : "");
  clearTimeout(_toastHideTimer);
  // 오류 메시지는 어느 시트/행/칸이 문제인지까지 구체적으로 적혀 있어 길어질 수
  // 있어서, 일반 안내(2.8초)보다 오래(7초) 붙잡아둔다.
  _toastHideTimer = setTimeout(hideToast, isErr ? 7000 : 2800);
}
function hideToast() { toast.className = "toast"; clearTimeout(_toastHideTimer); }
// 탭(클릭)하면 바로 닫힌다 — 폰에서는 7초가 길어서 가려진 버튼을 기다려야 했다.
toast.addEventListener("click", hideToast);
// 안내문(gen-error 등)이 이미 화면 안에 보이면 같은 말을 토스트로 또 띄우지 않는다.
function isInViewport(el) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight && r.height > 0;
}

// 업로드 실패는 토스트(7초, 자동으로 사라짐)만으로는 부족할 수 있다 — 어느 시트/행/
// 칸이 문제인지 구체적으로 적힌 긴 메시지를 천천히 읽고 파일을 고치는 동안에도
// 계속 보이도록, 해당 업로드 칸 바로 아래 상태 텍스트에 지속적으로 남겨둔다.
function showUploadError(statusEl, err) {
  const msg = (err && err.message) ? err.message : String(err);
  statusEl.textContent = "⚠ " + msg;
  statusEl.classList.add("upload-error");
}
function clearUploadError(statusEl) {
  statusEl.classList.remove("upload-error");
}

function esc(s) { return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
// 속성값 안에 들어가므로 따옴표를 반드시 둘 다 막는다 — 큰따옴표를 빼먹으면
// 이름에 `홍길동" onclick="...` 같은 걸 넣었을 때 없던 속성이 만들어진다.
function escAttr(s) { return esc(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }

// 이름·날짜를 onclick="..." 안의 JavaScript 문자열로 조립하지 않는다. HTML 이스케이프는
// JavaScript 문맥을 지켜주지 못한다 — 브라우저가 &#39;를 다시 '로 되돌린 뒤에야 JavaScript
// 파서가 보기 때문에, 이름에 작은따옴표가 있으면 거기서 문자열이 끝나고 그 뒤가 코드가 된다
// (실제로 "간호사');...//" 같은 이름으로 재현했다). 값은 data-*에만 담고, 클릭은 위임으로 받는다.
function delegateClick(root, selector, handler) {
  if (!root) return;
  root.addEventListener("click", (ev) => {
    const el = ev.target.closest(selector);
    if (el && root.contains(el)) handler(el, ev);
  });
}

// ================================================================ 정보 모달 — 사용자 매뉴얼로 가는 문
// 설명서는 manual.html 한 파일이다(사용자 결정 2026-11-22: "설명서 통합해서 하나로 … 그냥 사용자 매뉴얼로"). 그 전에는 이 창에
// 입력정보 설명서·출력정보 설명서 두 벌의 긴 글이 들어 있었고(app.js 안에 300줄), 같은 내용이 상세 사용가이드·한 장 요약·화면 따라하기·
// 사용 순서에도 따로 있어서 단추 이름 하나가 바뀌면 다섯 곳을 고쳐야 했다 — 늘 한두 곳이 낡았다. 글은 전부 매뉴얼로 옮겼다
// (tools/manual/body.html · tools/build_manual.py). 이 창은 매뉴얼의 절로 가는 문만 남긴다.
// 한동안 맨 아래에 '도움' 줄(문의 파일 받기 · 관리자 모드)이 있었는데 뺐다(사용자 2026-11-22: 매뉴얼 창에 도움 기능은 불필요) —
// 둘은 결과 화면 '도움말 · 기타'에 있다. 표를 못 만든 입력 화면에서는 문의 파일을 받을 길이 없어진 것이다(알고 정한 것 —
// 2026-11-24에 입력 화면 맨 아래에도 '도움말 · 기타'(문의 파일 받기 · 관리자 모드)를 넣었다가 2026-11-25에 사용자 결정으로 둘 다 뺐다 —
// "숨겨놔", "입력화면 맨밑에 관리자모드 왜 생김 빼". 그 줄은 파일 없이는 생성이 안 되던 하루(11-24) 동안 관리자가 들어올 길이었는데,
// 예제 값이 돌아와 누구든 그대로 생성해 결과 화면까지 갈 수 있다. 입력 화면에 되살리지 말 것 — 파트장 화면에 쓸 일 없는 단추가 생긴다.
// 관리자가 입력 화면에서 들어오는 길은 보이지 않는 입구 하나다 — 머리줄의 버전 배지(2026-12-19, openVocGate 옆).
// 보는 화면에 맞는 절로 연다: 입력 화면에서는 '입력 화면 따라하기', 결과 화면에서는 '출력 화면 따라하기'.
function infoHtml(isOutput) {
  // 맨 위는 보는 화면의 따라하기다 — 입력 화면에서는 '입력 화면 따라하기', 결과 화면에서는 '출력 화면 따라하기'(사용자 2026-11-22).
  // '사용자 매뉴얼 열기' 같은 말은 붙이지 않는다: 창 제목이 이미 그것이고, 누를 것은 가려는 곳의 이름이면 된다.
  // 그 아래 바로가기도 보는 화면의 것만 — 출력 화면에서 '처음 쓰는 달'·'전입'이 먼저 나오면 찾는 것이 아래쪽에 있는 줄 모른다.
  const a = (id, t) => `<a href="manual.html#${id}" target="_blank" rel="noopener">${t}</a>`;
  const jumps = isOutput
    ? [a("ref", "출력 화면 보는 법") + " · " + a("hard", "필수 위반이 남을 때"),
       a("fix", "칸 고치기") + " · " + a("swap", "맞교환"),
       a("night", "야간부터 정하고 나머지 만들기"),
       a("reup", "엑셀에서 고쳐 되올리기") + " · " + a("download", "출력 받기"),
       a("locked", "단추가 안 눌리거나 파일이 반려될 때") + " · " + a("help", "문의 · 오류")]
    : [a("first", "처음 쓰는 달") + " · " + a("input", "입력 화면 사용법"),
       a("movein", "전입") + " · " + a("dispatch", "파견") + " · " + a("moveout", "전출"),
       a("preg", "임신") + " · " + a("teamb", "B팀(신입)") + " · " + a("leave", "휴직·병가"),
       a("wanted", "원티드 신청") + " · " + a("help", "문의 · 오류")];
  return `<p class="manual-open">${a(isOutput ? "out" : "in", isOutput ? "출력 화면 따라하기" : "입력 화면 따라하기")}</p>
<ul class="manual-jump">${jumps.map(x => `<li>${x}</li>`).join("")}</ul>`;
}
$("#infoBtn").onclick = () => {
  $("#infoBody").innerHTML = infoHtml($("#intake").style.display === "none");
  $("#infoModalBackdrop").classList.add("show");
};
$("#closeInfoBtn").onclick = () => $("#infoModalBackdrop").classList.remove("show");
$("#infoModalBackdrop").onclick = (e) => { if (e.target.id === "infoModalBackdrop") e.currentTarget.classList.remove("show"); };
// Esc로도 닫힌다 — 근무 선택기는 Esc로 닫히는데 설명서만 안 닫혀, 키보드로 쓰는 사람은
// ✕ 버튼까지 Tab으로 가야 했다(2026-10-13 화면 훑기). 선택기가 열려 있으면 그쪽이 먼저다.
document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Escape" || picker) return;
  const bd = $("#infoModalBackdrop");
  if (bd.classList.contains("show")) { bd.classList.remove("show"); $("#infoBtn").focus(); }
});

// ================================================================ 입력 폼 채우기

function populateYearMonthSelects() {
  const curYear = new Date().getFullYear();
  $("#f_year").innerHTML = Array.from({ length: 7 }, (_, i) => curYear - 1 + i)
    .map(y => `<option value="${y}">${y}년</option>`).join("");
  $("#f_month").innerHTML = Array.from({ length: 12 }, (_, i) => i + 1)
    .map(m => `<option value="${m}">${m}월</option>`).join("");
}
populateYearMonthSelects();

function noteYearMonthEdit() {
  if (wantedYM) rebaseWantedToScreen();
  renderSourceBadges();
  const y = $("#f_year").value, m = $("#f_month").value;
  if (wantedSource === "sample") {
    // 예제 신청은 파일이 아니다 — "입력① 파일의 신청을 옮깁니다" 대신 예제가 그 달로 따라간다고만 알린다
    showToast(`연월 → ${y}년 ${m}월: 예제 신청 ${formRequests.length}건도 ${m}월 날짜로 옮깁니다` +
              (wantedDropped.length ? ` (${m}월에 없는 날짜 ${wantedDropped.length}건은 뺌)` : ""));
    renderStaffSummary();
  } else if (ymMismatch()) {
    showToast(`연월 → ${y}년 ${m}월: 화면 연월로 만듭니다 — 입력① 파일(${wantedYM.year}년 ${wantedYM.month}월)의 ` +
              `신청 ${formRequests.length}건은 날짜의 '일'만 보고 ${m}월에 적용합니다` +
              (wantedDropped.length ? ` (${m}월에 없는 날짜 ${wantedDropped.length}건은 뺌)` : ""));
  } else {
    showToast(`연월 → ${y}년 ${m}월: 화면에서 고른 값이 쓰입니다`);
  }
}
$("#f_year").onchange = () => { seedHolidaysForYear(parseInt($("#f_year").value, 10)); renderHolidayCalendar(); noteYearMonthEdit(); renderStaffTableYmNote(); };
$("#f_month").onchange = () => { renderHolidayCalendar(); noteYearMonthEdit(); renderStaffTableYmNote(); };

// 연/월을 코드에서 바꿀 때 쓴다. 연도 목록은 올해 기준 7년치뿐이라, 그 밖의 해를
// 그냥 대입하면 select가 조용히 안 바뀐다 — 없으면 항목을 만들어 넣는다.
function setFormYearMonth(year, month) {
  const ySel = $("#f_year");
  if (!Array.from(ySel.options).some(o => Number(o.value) === year)) {
    const opt = document.createElement("option");
    opt.value = String(year);
    opt.textContent = `${year}년`;
    ySel.appendChild(opt);
    Array.from(ySel.options).sort((a, b) => Number(a.value) - Number(b.value))
      .forEach(o => ySel.appendChild(o));
  }
  ySel.value = String(year);
  $("#f_month").value = String(month);
  seedHolidaysForYear(year);
  renderHolidayCalendar();
  renderStaffTableYmNote();
  saveSettings();
}

// 입력① 원티드표 양식 — "설정"의 연/월과 지금 알고 있는 인원 목록으로 매번 새로
// 만든다(달마다 일수가 다르므로 고정 파일로는 못 맞춘다). 별도 선택 없이 "설정"
// 연/월을 그대로 쓴다 — 원티드표는 늘 같은 달 것이라 따로 고를 필요가 없다. 인원의
// 직급·숙련도·가능근무·비고까지 현재 값으로 미리 채워 내려줘서, 다시 올릴 때 필요한
// 부분만 고치면 된다.
window.downloadWantedTemplate = async function () {
  const year = parseInt($("#f_year").value, 10);
  const month = parseInt($("#f_month").value, 10);
  // 올린 명단이 아직 없으면(예제 값을 쓰는 중이거나 명단이 비었으면) 샘플 병동 명단을 예시로 채워 준다 — 빈 양식은 어느 칸에 무엇을
  // 적는지 알 수 없다. 신청 칸은 비워서 준다.
  const example = sampleOn() || !formStaff.length;
  const staff = (example ? staffOfSample : formStaff).map(s => ({ id: s.id, role: s.role, level: s.level,
                                      allowed_shifts: s.allowed, flags: s.flags }));
  await apiDownloadWantedTemplate(
    { year, month, staff, team_b_names: example ? sampleTeamB : teamBNamesFromForm() },
    `입력1_원티드표_${year}-${String(month).padStart(2, "0")}.xlsx`);
  if (example && staff.length) {
    showToast(`양식에 샘플 병동 명단 ${staff.length}명이 예시로 들어 있습니다 — 우리 병동 명단으로 고쳐서 올려 주세요`);
  }
};

// 결과 화면의 다운로드 두 개 — 어느 판이냐에 따라 받는 방법이 다르다(platform.js).
// 엑셀에서 고친 월간근무표를 되올린다 — 재생성 없이 그 값 그대로 화면에 반영.
// 올린 직후에만 '즉시/재생성' 두 갈래를 띄운다. 그 '직후'를 시각이 아니라 **회차**로
// 잡는다 — 시각으로 잡았더니 한 번 올린 뒤로는 생성·재생성·되돌리기를 해도 배너가
// 계속 떠 있었고, "올린 수정본이 반영되었습니다"라는 문구가 사실이 아닌 채로 남았다.
// 늘 떠 있으면 '② 재생성'이 눌리기 쉬운데 그건 고정 칸 말고 표 전체를 다시 짜는,
// 되돌릴 수 없는 동작이다.
let uploadedMonthRound = -1;
// 방금 올린 파일이 '앞서 고쳐 고정해 둔 칸'을 다른 값으로 바꿨으면 그 목록 — 반영 카드에 적어 둔다(예전에 받아 둔 사본을 올린 것일 수 있다).
let uploadedOverwrote = [];
const monthUploadJustApplied = () => ST && ST.round === uploadedMonthRound;

window.uploadMonth = () => openFileInput($("#monthInput"));

window.downloadBothOutputs = async function () {
  // 기존 다운로드 버튼 두 개는 필수 위반이 남아 있으면 한 번 묻는다. 이 분기만
  // 그 확인을 안 거치면, 새로 생긴 길로는 못 채운 칸이 있는 근무표가 아무 경고 없이
  // 나간다 — 같은 파일을 받는 동작이 어느 버튼을 눌렀느냐로 갈리면 안 된다.
  if (!confirmDownloadWithViolations()) return;
  await apiDownload("xlsx_ocs", { sample: tableFromSample });
  // 두 번째를 곧바로 시작하지 않고 한 박자 쉰다. 브라우저에 따라 짧은 간격의 연속
  // 다운로드를 하나로 묶거나 두 번째를 막는다 — 그러면 출력①만 받고 끝난 줄 안다.
  await new Promise(r => setTimeout(r, 400));
  await apiDownload("staff_table", { sample: tableFromSample });
  nextMonthCardOn = true;
  renderNextMonthCard();
};

window.regenerateThenDownload = async function () {
  showGenOverlay("고친 칸은 두고 나머지를 다시 짜는 중입니다…", thoroughOn(), true);
  if (lastStaffing && lastStaffing.level && lastStaffing.level !== "ok") {
    markGenOverlaySlow("인원이 빠듯해 평소보다 오래 걸립니다 — 다시 계산 중입니다…");
  }
  const before = (ST && ST.grid) || {};
  try {
    ST = await api("/api/regenerate", genOpts());
    let moved = 0;
    for (const sid in ST.grid) {
      const a = before[sid];
      if (!a) continue;
      const b = ST.grid[sid];
      for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) moved++;
    }
    uploadedMonthRound = -1;
    SWAP = null;
    render();
    showToast(`고정 ${(ST.locked || []).length}칸은 그대로, 다른 칸 ${moved}개 바뀜 — ${ST.round}회차(이 입력으로 ${ST.round}번째 짠 표)`);
    refreshFragile();
    await downloadBothOutputs();
  } catch (e) {
  } finally {
    hideGenOverlay();
  }
};

window.applyUploadedMonth = async function (f) {
  showGenOverlay("올린 근무표를 화면에 반영하는 중입니다…");
  const before = (ST && ST.grid) || {};
  try {
    const beforeB = (ST && ST.team_b_grid) || {};
    let next = await apiUpload("/api/upload_month", f);
    if (next && next.needs_confirm) {
      // 한 사람의 날짜 칸이 통째로 빈 파일 — 서버는 아직 아무것도 바꾸지 않았다. 확인을 받으면 같은 파일을 다시 올려 반영한다.
      if (!confirm(`${next.message}\n\n그래도 이 파일대로 반영하시겠습니까?`)) {
        // 취소했다고 계산 쪽에 알린다. 안 알리면 이 파일이 '확인을 기다리는 파일'로 남아, 같은 파일을 다시 고르면
        // 두 번째 올리기가 확인으로 읽혀 묻지 않고 반영된다(한 사람의 한 달이 통째로 쉼 — 2026-11-26 GPT 종합검증).
        await api("/api/upload_month/cancel", { method: "POST" });
        showToast("파일을 반영하지 않았습니다 — 표는 그대로입니다"); return;
      }
      next = await apiUpload("/api/upload_month", f);
    }
    let moved = 0;
    for (const sid in next.grid) {
      const a = before[sid];
      if (!a) continue;
      const b = next.grid[sid];
      for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) moved++;
    }
    // 신입(B팀) 행은 엔진 grid에 없다 — 여기서 안 세면 신입만 고친 파일을 올렸을 때
    // "바뀐 칸이 없습니다"가 떠서, 반영은 됐는데 안 된 것처럼 보인다.
    for (const name in next.team_b_grid || {}) {
      const a = beforeB[name] || [];
      const b = next.team_b_grid[name] || [];
      for (let i = 0; i < b.length; i++) if ((a[i] || "") !== (b[i] || "")) moved++;
    }
    ST = next;
    // 바뀐 칸이 없으면 '수정본이 반영되었습니다 — 어떻게 할까요?' 카드를 띄우지 않는다 — "바뀐 칸이 없습니다"와 나란히 떠서
    // 반영됐다는 건지 안 됐다는 건지 알 수 없었다(2026-11-14 화면 훑기).
    if (next.night_stage) {
      // 야간만 보는 화면에 '야간만 받은 파일'을 되올린 것 — 적은 칸은 정해 둔 칸이 됐고 나머지는 아직 안 정했다.
      // '그대로 받기 / 재생성' 갈래는 띄우지 않는다(다 찬 표가 아니다). 다음 할 일은 표 위의 '나머지 자동 생성'이다.
      uploadedMonthRound = -1;
      render({ keepScroll: true });
      const n = next.uploaded_cells || 0;
      showToast(n ? `${n}칸을 파일대로 정해 두었습니다 — 표 위의 [나머지 자동 생성]을 누르면 나머지를 짭니다` : "바뀐 칸이 없습니다 — 화면과 같은 파일입니다");
      return;
    }
    uploadedMonthRound = moved ? next.round : -1;
    uploadedOverwrote = moved ? (next.uploaded_overwrote || []) : [];
    render();
    showToast(moved ? `${moved}칸을 화면에 반영했습니다` + (uploadedOverwrote.length ? ` — ⚠ 그중 ${uploadedOverwrote.length}칸은 앞서 고쳐 둔 칸입니다(파일 줄 아래 안내를 봐 주세요)` : "")
                    : "바뀐 칸이 없습니다 — 화면의 근무표와 같은 파일입니다", moved && uploadedOverwrote.length > 0);
  } catch (e) {
  } finally {
    hideGenOverlay();
  }
};

// 예전에 받아 둔 출력①(다른 사본)을 올리면 그 사이에 고친 칸이 옛 값으로 되돌아간다. 막지는 않고(알고 다시 고친 것일 수 있다)
// 누구의 며칠이 무엇에서 무엇으로 바뀌었는지 반영 카드에 적는다 — 조용히 지나가면 앞 수정이 사라진 줄 모른다(2026-11-26 GPT 종합검증).
function uploadOverwroteNote() {
  if (!uploadedOverwrote.length || !ST) return "";
  const nm = (v) => (v === "OFF" || v === "/" ? "쉼" : (v || "빈칸"));
  const one = (o) => `${esc(o.staff_id)} ${o.day + 1}일 ${esc(nm(o.was))}→${esc(nm(o.now))}`;
  const more = uploadedOverwrote.length > 5 ? ` 외 ${uploadedOverwrote.length - 5}칸` : "";
  return `<p class="hint branch-warn" id="uploadOverwroteNote" role="status">⚠ <b>앞서 고쳐 고정해 둔 칸 ${uploadedOverwrote.length}개가 이 파일의 값으로 바뀌었습니다</b> — ` +
    `${uploadedOverwrote.slice(0, 5).map(one).join(", ")}${more}. 알고 고치신 것이면 그대로 두시면 됩니다. ` +
    `<b>예전에 받아 둔 파일</b>을 올리신 것이면 표 위의 '↶ 되돌리기'로 되돌린 뒤, 지금 화면에서 새로 받은 출력①을 고쳐 올려 주세요.</p>`;
}
window.downloadXlsxOcs = () => apiDownload("xlsx_ocs", { sample: tableFromSample });
window.gotoPending = () => { const el = $("#pendingSec"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };
// 출력②를 받으면 '다음 달 준비' 카드를 켠다 — 그 파일이 다음 달 입력②라는 것을 받은 그 자리에서 말한다.
window.downloadStaffTable = async () => { await apiDownload("staff_table", { sample: tableFromSample }); nextMonthCardOn = true; renderNextMonthCard(); };

function renderHolidayCalendar() {
  const y = parseInt($("#f_year").value, 10);
  const m = parseInt($("#f_month").value, 10);
  if (!y || !m) return;
  const startDow = new Date(y, m - 1, 1).getDay();   // 0=일
  const numDays = new Date(y, m, 0).getDate();
  const holSet = new Set(formHolidays);
  const subSet = new Set(formSubHolidays);
  // toISOString()은 UTC라 한국시간 0~9시에는 '오늘'이 어제로 칠해진다 — 현지 날짜로 만든다.
  const _t = new Date();
  const todayIso = `${_t.getFullYear()}-${String(_t.getMonth() + 1).padStart(2, "0")}-${String(_t.getDate()).padStart(2, "0")}`;

  let html = '<table class="cal-table"><thead><tr>';
  for (const w of ["일", "월", "화", "수", "목", "금", "토"]) html += `<th>${w}</th>`;
  html += "</tr></thead><tbody><tr>";
  for (let i = 0; i < startDow; i++) html += '<td class="cal-empty"></td>';
  let col = startDow;
  for (let day = 1; day <= numDays; day++) {
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const dow = col % 7;
    let cls = "cal-day";
    if (dow === 0) cls += " cal-sun";
    if (dow === 6) cls += " cal-sat";
    if (holSet.has(iso)) cls += " cal-hol";
    else if (subSet.has(iso)) cls += " cal-sub";
    if (iso === todayIso) cls += " cal-today";
    html += `<td class="${cls}" data-iso="${iso}">${day}</td>`;
    col++;
    if (col % 7 === 0 && day !== numDays) html += "</tr><tr>";
  }
  if (col % 7 !== 0) for (let i = col % 7; i < 7; i++) html += '<td class="cal-empty"></td>';
  html += "</tr></tbody></table>";
  $("#holidayCalendar").innerHTML = html;
}

window.toggleHolidayDate = function (iso) {
  if (formHolidays.includes(iso)) {
    formHolidays = formHolidays.filter(d => d !== iso);
    formSubHolidays.push(iso);
  } else if (formSubHolidays.includes(iso)) {
    formSubHolidays = formSubHolidays.filter(d => d !== iso);
  } else {
    formHolidays.push(iso);
  }
  renderHolidayCalendar();
};

// 이 앱으로 만드는 것은 늘 '다음 달' 근무표다 — 열 때마다 그 달로 맞춰준다.
function nextMonth() {
  const d = new Date();
  d.setDate(1);                 // 31일에 열면 달이 두 칸 건너뛰는 것을 막는다
  d.setMonth(d.getMonth() + 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

function fillForm(cfg, asVoc) {
  $("#f_ward").value = cfg.ward_id || "";
  const nm = nextMonth();
  $("#f_year").value = nm.year;
  $("#f_month").value = nm.month;
  const p = cfg.params || {};
  $("#f_maxnights").value = p.off_max_per_month ?? 6;
  $("#f_maxconsecutive").value = p.max_consecutive_work ?? 5;
  $("#f_nightquota_low").value = p.night_quota_low ?? 4;
  $("#f_nightquota_high").value = p.night_quota_high ?? 6;
  $("#f_advanced_track").value = (p.advanced_track_staff || []).join("\n");
  updateAdvancedTrackCount();
  // 공휴일은 서버가 준 값이 아니라 화면이 고른 '그 해'로 다시 잡는다. 예전엔 샘플이
  // 준 값을 그대로 썼는데, 샘플의 연월과 위 nextMonth()가 고른 연월이 다른 달에는
  // (샘플을 구운 달이 지나면 항상 그렇다) 달력에 공휴일이 하나도 안 뜨거나 남의 달
  // 공휴일이 떴다. 휴일수는 잔휴·주말야간 계산의 기준이라 조용히 틀리면 안 된다.
  seedHolidaysForYear(nm.year);
  renderHolidayCalendar();

  // cfg의 명단은 두 가지로 온다. 관리자 모드(asVoc)면 그 문의를 만든 사람 화면의 명단이라 그대로 쓴다(staffOfVoc).
  // 그 밖(처음 열 때)은 샘플 병동 명단이다 — 올린 파일이 하나도 없을 때의 예제 값이고(sampleOn), 양식의 예시로도 쓴다.
  // 실제로 쓸 명단은 recomputeStaff() 한 곳에서 정한다.
  const roster = (cfg.staff || []).map(s => ({
    id: s.id, role: s.role, level: s.level,
    allowed: [...(s.allowed_shifts || [])], flags: [...(s.flags || [])],
  }));
  if (asVoc) { staffOfVoc = roster; teamBBase = [...(p.team_b_names || [])]; }
  else { staffOfSample = roster; sampleTeamB = [...(p.team_b_names || [])]; teamBBase = []; }
  recomputeStaff();
  applyTeamB();

  const ms = p.min_staff || {};
  const byDow = ms.weekday_by_dow || {};
  minStaffWeekdayExpanded = Object.keys(byDow).length > 0;
  renderMinStaffTable();
  for (const [key] of MIN_STAFF_ROWS) {
    for (const [col] of MIN_STAFF_COLS) {
      if (col === "weekday" && minStaffWeekdayExpanded) continue;
      const el = document.getElementById(`ms_${key}_${col}`);
      if (el) el.value = (ms[col] && ms[col][key] !== undefined) ? ms[col][key] : 0;
    }
    if (minStaffWeekdayExpanded) {
      for (const [dow] of MIN_STAFF_DOWS) {
        const day = byDow[dow] || ms.weekday || {};
        const el = document.getElementById(`ms_${key}_weekday_${dow}`);
        if (el) el.value = day[key] !== undefined ? day[key] : 0;
      }
    }
  }

  fillPrnMix(p.prn_mix);
  { const wf = $("#wantedFirstChk"); if (wf) wf.checked = !!p.wanted_first; }

  formRequests = (cfg.requests || []).map(r => ({ ...r, priority: r.priority ?? 1 }));

  formCarryover = Object.entries(cfg.prev_month_carryover || {}).map(([sid, v]) => ({
    staff_id: sid, last_shift_type: v.last_shift_type || "OFF",
    consecutive_work_days: v.consecutive_work_days || 0,
    night_block_remaining_off: v.night_block_remaining_off || 0,
    trailing_night_count: v.trailing_night_count || 0,
  }));
}

function renderMinStaffTable() {
  const thead = $("#minStaffTable thead");
  const tbody = $("#minStaffTable tbody");
  let headHtml = "<tr><th>근무</th>";
  if (minStaffWeekdayExpanded) {
    headHtml += MIN_STAFF_DOWS.map(([, dowLabel]) => `<th>${dowLabel}</th>`).join("");
  } else {
    headHtml += "<th>평일</th>";
  }
  headHtml += `<th>토요일</th><th title="일요일도 이 값을 씁니다">공휴일</th></tr>`;
  thead.innerHTML = headHtml;

  tbody.innerHTML = MIN_STAFF_ROWS.map(([key, label]) => {
    let cells = "";
    if (minStaffWeekdayExpanded) {
      cells += MIN_STAFF_DOWS.map(([dow, dowLabel]) =>
        `<td data-label="${dowLabel}"><input type="number" min="0" step="1" required placeholder="0" id="ms_${key}_weekday_${dow}" value="0"></td>`).join("");
    } else {
      cells += `<td data-label="평일"><input type="number" min="0" step="1" required placeholder="0" id="ms_${key}_weekday" value="0"></td>`;
    }
    cells += `<td data-label="토요일"><input type="number" min="0" step="1" required placeholder="0" id="ms_${key}_saturday" value="0"></td>`;
    cells += `<td data-label="공휴일"><input type="number" min="0" step="1" required placeholder="0" id="ms_${key}_sunday_holiday" value="0"></td>`;
    return `<tr><td data-label="근무"><b>${label}</b></td>${cells}</tr>`;
  }).join("");

  updateMinStaffDowToggle();
}

// 근무인력 표에서 Tab은 아래 칸으로 간다(사용자 2026-12-19: "탭 누르면 빈칸 아래로 내려가게 — 우측 이동 말고"). 파트장은 평일 D·E·N·prn을
// 세로로 채운 뒤 토요일·공휴일 열로 넘어간다 — 브라우저의 Tab은 문서 순서(오른쪽)라 한 줄에 한 번씩 되돌아와야 했다.
// 열의 맨 아래에서는 다음 열의 맨 위로, Shift+Tab은 거꾸로. 표의 첫 칸에서 Shift+Tab·끝 칸에서 Tab은 막지 않는다 — 표 밖으로 나가는 길이다.
// 폰에서는 표가 카드로 접혀(근무마다 한 덩어리) 문서 순서가 곧 세로라 그대로 둔다.
document.getElementById("minStaffTable").addEventListener("keydown", (ev) => {
  if (ev.key !== "Tab" || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  const inp = ev.target.closest("input");
  if (!inp || window.matchMedia("(max-width: 680px)").matches) return;
  const rows = [...document.querySelectorAll("#minStaffTable tbody tr")].map(tr => [...tr.querySelectorAll("input")]);
  const r = rows.findIndex(row => row.includes(inp));
  if (r < 0) return;
  const c = rows[r].indexOf(inp), nRow = rows.length, nCol = rows[r].length;
  const idx = c * nRow + r + (ev.shiftKey ? -1 : 1);
  if (idx < 0 || idx >= nRow * nCol) return;
  const next = (rows[idx % nRow] || [])[Math.floor(idx / nRow)];
  if (!next) return;
  ev.preventDefault();
  next.focus();
  if (next.select) next.select();
});

// 표 밖의 버튼·설명 문구 — 무엇을 하는 기능인지, 지금 어떤 상태인지 글로 알려준다
// (예전엔 "평일 ▾" 헤더를 눌러야 펼쳐지는 숨은 토글이라 처음 쓰는 사람은 알 수 없었다).
function updateMinStaffDowToggle() {
  const btn = $("#msWeekdayToggle");
  const hint = $("#msWeekdayHint");
  if (!btn) return;
  if (minStaffWeekdayExpanded) {
    btn.textContent = "↩ 평일 하나로 합치기";
    if (hint) hint.textContent = "월~금을 따로 지정하는 중입니다. 합치면 월요일 값으로 통일됩니다.";
  } else {
    btn.textContent = "＋ 평일을 요일별로 나누기";
    if (hint) hint.textContent = "평일 근무인력이 요일마다 다르면 눌러서 월~금을 각각 입력할 수 있습니다.";
  }
  btn.onclick = () => toggleMinStaffWeekdayExpand(!minStaffWeekdayExpanded);
}

// 펼치기: 지금 "평일" 공통값을 5칸에 그대로 채워 넣어(값이 갑자기 0으로 안 보이게)
// 시작한다. 접기: 월요일 칸 값을 대표값으로 남긴다(요일별 차이는 접으면 사라짐 —
// "다시 공통값 하나로 돌아간다"는 의도된 동작이라 별도 로직으로 살리지 않는다).
function toggleMinStaffWeekdayExpand(expand) {
  if (expand === minStaffWeekdayExpanded) return;
  // 표를 통째로 다시 그리므로 모든 칸이 value="0"으로 새로 만들어진다 — 평일뿐
  // 아니라 토요일·일요일 칸도 반드시 같이 담아뒀다 되돌려놔야 한다(예전엔 평일만
  // 복원해서, 펼치기만 눌러도 토/일 인력이 조용히 0으로 리셋됐다).
  const weekday = {};
  const rest = {};
  for (const [key] of MIN_STAFF_ROWS) {
    weekday[key] = expand
      ? (document.getElementById(`ms_${key}_weekday`)?.value || "0")
      : (document.getElementById(`ms_${key}_weekday_0`)?.value || "0");
    for (const col of ["saturday", "sunday_holiday"]) {
      rest[`${key}_${col}`] = document.getElementById(`ms_${key}_${col}`)?.value || "0";
    }
  }
  minStaffWeekdayExpanded = expand;
  renderMinStaffTable();
  for (const [key] of MIN_STAFF_ROWS) {
    if (expand) {
      for (const [dow] of MIN_STAFF_DOWS) {
        document.getElementById(`ms_${key}_weekday_${dow}`).value = weekday[key];
      }
    } else {
      document.getElementById(`ms_${key}_weekday`).value = weekday[key];
    }
    for (const col of ["saturday", "sunday_holiday"]) {
      document.getElementById(`ms_${key}_${col}`).value = rest[`${key}_${col}`];
    }
  }
}
renderMinStaffTable();

// 인원(직급/숙련도/가능근무/비고) · 원티드 신청 · 전월이월은 더 이상 화면에서 직접
// 타이핑하지 않는다 — 인원+원티드는 입력①, 전월이월은 입력②가 전담한다(둘 다 파일
// 업로드로만 채워짐). formStaff/formRequests/formCarryover는 여전히 그 업로드 결과를
// 담는 내부 상태로 남아있고, 아래 요약 텍스트로만 화면에 반영 상태를 보여준다.
function renderStaffSummary() {
  const el = $("#staffSummary");
  if (!el) return;
  // 단추 아래 한 줄 — 입력①이 올라가 있는지, 올라가 있으면 무엇이 들었는지(연월·인원·원티드 수·B팀). 아무것도 안 올렸으면
  // 예제 값이 들어 있다고 말한다(사용자 2026-11-25 — 위 staffOfSample의 풀이). 예제 값조차 없으면(받지 못했거나, 명단 없는 파일만
  // 올렸으면) "입력 파일이 없습니다"이고 그때는 생성이 막힌다(runGenerate).
  const n = formStaff.length, req = formRequests.length, tb = teamBNamesFromForm().length;
  const fromFile = staffFromWanted;
  const sample = !fromFile && sampleOn();
  el.classList.toggle("sample", sample);
  const bad1 = fromFile && !!wantedYM && ymMismatch();   // 문제가 있으면 초록 ✓가 아니라 노란 ⚠ — 아래 안내와 같은 말을 해야 한다
  el.classList.toggle("on", fromFile && !bad1);
  el.classList.toggle("warn", bad1);
  if (fromFile) {
    el.textContent = `${bad1 ? "⚠" : "✓"} 입력① 반영 — ${wantedActiveTag ? wantedActiveTag + " · " : ""}인원 ${n}명 · 원티드 ${req}건${tb ? ` · B팀 ${tb}명` : ""}`;
  } else if (VOC_VIEW && staffOfVoc.length) {
    el.textContent = `관리자 모드 — 문의의 명단 ${n}명 · 신청 ${req}건`;
  } else if (staffOfAnnual.length) {
    // 명단 칸을 비운 입력①(신청만 읽힌 파일)을 올린 경우 — "파일이 없습니다"·"신청 없음"이라고 하면 방금 올린 사람에게 틀린 말이다
    el.textContent = wantedSource === "file"
      ? `입력①에는 명단이 없습니다 — 입력②의 명단 ${n}명에 입력①의 신청 ${req}건으로 만듭니다`
      : `입력 파일이 없습니다 — 입력②의 명단 ${n}명으로 만듭니다(원티드 신청 없음)`;
  } else if (sample) {
    el.textContent = `예제 값 — 예제 병동 ${n}명 · 예제 신청 ${req}건${tb ? ` · B팀 ${tb}명` : ""} (본인 파일을 올리면 바뀝니다)`;
  } else {
    el.textContent = wantedSource === "file"
      ? `입력①에 명단이 없습니다(신청 ${req}건만 읽었습니다) — 명단이 든 원티드표를 올려야 근무표를 만들 수 있습니다`
      : "입력 파일이 없습니다 — 올려야 근무표를 만들 수 있습니다";
  }
  renderWantedYmNote();
}
// 올린 입력①에 문제가 있으면 올린 자리 바로 아래에 알린다 — 지금은 '파일의 연월이 화면과 다르다' 한 가지다(입력②의 같은 자리는
// renderStaffTableYmNote). 같은 내용이 위 연월 칸 옆(#ymNotice)에도 뜨지만 폰에서는 그 칸이 화면 밖이라, 올린 사람은 못 본다.
// 예전에는 생성 버튼 위 한 줄(#genSummary)이 두 파일의 상태를 한데 적었는데, 칸 밖에 떠 있고 위의 요약과 같은 말이라 뺐다
// (사용자 2026-11-14). 파일이 없으면 없다고, 올리면 무엇이 들었는지, 문제가 있으면 그 문제를 — 전부 그 파일 칸 안에서 말한다.
function renderWantedYmNote() {
  const el = $("#wantedYmNote");
  if (!el) return;
  if (!wantedYM || wantedSource === "sample" || !ymMismatch()) { el.style.display = "none"; el.textContent = ""; return; }
  const sc = screenYM();
  el.style.display = "";
  el.innerHTML = `⚠ <b>${wantedYM.year}년 ${wantedYM.month}월</b> 표입니다 — 화면은 ${sc.year}년 ${sc.month}월입니다. ` +
    `근무표는 화면 연월로 만들고, 신청은 날짜의 '일'만 보고 ${sc.month}월에 적용합니다` +
    (wantedDropped.length ? `(${sc.month}월에 없는 날짜 ${wantedDropped.length}건은 뺐습니다)` : "") + `. ` +
    `<button type="button" class="small note-btn" id="wantedYmFixBtn">화면을 ${wantedYM.year}년 ${wantedYM.month}월로 맞추기</button>`;
  $("#wantedYmFixBtn").onclick = () => {
    const y = wantedYM.year, mo = wantedYM.month;
    setFormYearMonth(y, mo); rebaseWantedToScreen(); renderSourceBadges();
    showToast(`화면 연월을 입력①과 같은 ${y}년 ${mo}월로 맞췄습니다`);
  };
}
// 입력②의 같은 줄 — 몇 월까지의 근무표인지, 몇 명·며칠치인지. 숫자는 Worker가 지금 들고 있는 것(staff_table_status)이다.
let staffTableInfo = null;   // {staff_count, annual_days} — refreshStaffTableStatus가 채운다
function renderStaffTableSummary() {
  const el = $("#staffTableSummary");
  if (!el) return;
  const bad2 = staffTableLoaded && staffTableLinked() === false;
  // 예제 값을 쓰는 중이면 이 칸도 그렇다고 말한다(사용자 2026-11-25: "예제 파일 들어 있다고 입력1에만 써 있음 … 입력2 밑에도 써 줘").
  // 예제 값에는 전월 근무표가 없다 — 이월 없이(처음 쓰는 달로) 만든다. 없는 예시 파일이 들어 있는 것처럼 적지 않는다.
  const sample = !staffTableLoaded && sampleOn();
  el.classList.toggle("sample", sample);
  el.classList.toggle("on", staffTableLoaded && !bad2);
  el.classList.toggle("warn", bad2);
  if (sample) { el.textContent = "예제 값 — 전월 근무표 없음 · 이월정보 없이 만듭니다 (본인 파일을 올리면 바뀝니다)"; return; }
  if (!staffTableLoaded) { el.textContent = "입력 파일이 없습니다 — 없으면 이월정보 없이 만듭니다(처음 쓰는 달)"; return; }
  const m = /^(\d{4})-(\d{2})/.exec(String(staffTableLastDate || ""));
  const until = m ? `${Number(m[1])}년 ${Number(m[2])}월까지` : "";
  const info = staffTableInfo || {};
  el.textContent = (bad2 ? "⚠" : "✓") + " 입력② 반영 — " + [until, info.staff_count ? `인원 ${info.staff_count}명` : "", info.annual_days ? `근무표 ${info.annual_days}일치` : ""].filter(Boolean).join(" · ");
}

// ================================================================ 값의 출처 표시
// 어느 값이 어디서 왔고 지금 무엇이 쓰이는지를 화면에 늘 적어 둔다. 파일을 올리면 설정도 따라올
// 거라 믿고 화면 값을 안 본 채 생성해, 연속근무제한 2로 전원 이틀씩 끊긴 12월 근무표가 나간 적이
// 있다. 파일이 주는 것(연월·인원·신청)과 화면이 주는 것(설정·근무인력)을 갈라서 보여주고, 화면에서
// 바꾸면 "그 값이 쓰인다"고 그 자리에서 말한다. 연월만은 둘 다 줄 수 있어 어긋나면 노랗게 켠다.
let settingsSource = "sample";   // sample | saved | screen
let lastScreenEdit = "";         // "연속근무제한 → 4"
const FIELD_LABELS = { f_ward: "병동명", f_maxnights: "월 최대야간", f_maxconsecutive: "연속근무제한",
                       f_nightquota_low: "야간목표하한", f_nightquota_high: "야간목표상한" };
const DOW_SHORT = ["월", "화", "수", "목", "금"];
function fieldLabel(el) {
  if (!el || !el.id) return "";
  if (FIELD_LABELS[el.id]) return FIELD_LABELS[el.id];
  const m = /^ms_(.+?)_(weekday|saturday|sunday_holiday)(?:_(\d))?$/.exec(el.id);
  if (!m) return "";
  const col = (MIN_STAFF_COLS.find(([c]) => c === m[2]) || [])[1] || m[2];
  return `근무인력 ${col}${m[3] !== undefined ? ` ${DOW_SHORT[Number(m[3])]}요일` : ""} ${m[1]}`;
}
function screenYM() {
  return { year: parseInt($("#f_year").value, 10), month: parseInt($("#f_month").value, 10) };
}
function ymMismatch() {
  if (!wantedYM) return false;
  const s = screenYM();
  return wantedYM.year !== s.year || wantedYM.month !== s.month;
}
// 입력①의 신청·전입일을 화면 연월에 맞춰 다시 매긴다 — 날짜의 '일'만 살리고 연·월은 화면 것.
// 화면 달에 없는 날(30일 달의 31일)은 빼고 wantedDropped에 적어 화면이 말하게 한다.
function rebaseWantedToScreen() {
  const s = screenYM();
  const nd = new Date(s.year, s.month, 0).getDate();
  const ym = `${s.year}-${String(s.month).padStart(2, "0")}`;
  wantedDropped = [];
  formRequests = [];
  for (const r of wantedRequestsRaw) {
    const day = parseInt(String(r.date).slice(8, 10), 10);
    if (!(day >= 1 && day <= nd)) { wantedDropped.push(`${r.staff_id} ${day}일 ${shiftText(r.type, true)}`); continue; }
    formRequests.push({ ...r, date: `${ym}-${String(day).padStart(2, "0")}` });
  }
  wantedTransferInDates = {};
  for (const [sid, ds] of Object.entries(wantedTransferInDatesRaw)) {
    const day = parseInt(String(ds).slice(8, 10), 10);
    if (day >= 1 && day <= nd) wantedTransferInDates[sid] = `${ym}-${String(day).padStart(2, "0")}`;
  }
}
function renderYmNotice() {
  const box = $("#ymNotice");
  if (!box) return;
  if (!wantedYM || wantedSource === "sample" || !ymMismatch()) { box.style.display = "none"; box.innerHTML = ""; return; }
  const s = screenYM();
  const dropped = wantedDropped.length
    ? `<p class="ym-notice-sub">⚠ ${s.month}월에 없는 날짜라 뺀 신청 ${wantedDropped.length}건: ${esc(wantedDropped.slice(0, 6).join(", "))}${wantedDropped.length > 6 ? " 외 " + (wantedDropped.length - 6) + "건" : ""}</p>`
    : "";
  box.style.display = "";
  box.innerHTML =
    `<div class="ym-notice-head">파일과 화면의 연월이 다릅니다</div>` +
    `<div class="ym-notice-flow">` +
      `<span class="ym-chip file">📄 입력① 파일 <b>${wantedYM.year}년 ${wantedYM.month}월</b></span>` +
      `<span class="ym-arrow">→</span>` +
      `<span class="ym-chip screen">🖥 화면 연월 <b>${s.year}년 ${s.month}월</b></span>` +
    `</div>` +
    `<p class="ym-notice-sub">근무표는 <b>화면 연월 ${s.year}년 ${s.month}월</b>로 만듭니다. 파일의 신청 ${formRequests.length}건은 날짜의 '일'만 보고 ${s.month}월에 적용합니다.</p>` +
    dropped +
    `<button type="button" class="small" id="ymAdoptFileBtn">화면 연월을 파일에 맞추기 (${wantedYM.year}년 ${wantedYM.month}월)</button>`;
  $("#ymAdoptFileBtn").onclick = () => {
    setFormYearMonth(wantedYM.year, wantedYM.month);
    rebaseWantedToScreen();
    renderSourceBadges();
    showToast(`화면 연월을 입력①과 같은 ${wantedYM.year}년 ${wantedYM.month}월로 맞췄습니다`);
  };
}
function renderSourceBadges() {
  const ym = $("#ymSource");
  if (ym) {
    if (!wantedYM || wantedSource === "sample") { ym.className = "src-badge"; ym.textContent = ""; }
    else if (ymMismatch()) {
      ym.className = "src-badge warn show";
      ym.textContent = `화면 연월로 만듭니다 — 입력① 파일은 ${wantedYM.year}년 ${wantedYM.month}월`;
    } else { ym.className = "src-badge show"; ym.textContent = `입력①과 같은 달(${wantedYM.year}년 ${wantedYM.month}월)`; }
  }
  renderYmNotice();
  const head = "이 값들은 파일에서 오지 않습니다 — ";
  const text = {
    sample: head + "지금은 샘플 병동 기본값입니다. 우리 병동 값으로 고쳐 쓰세요.",
    saved: head + "지금은 이 브라우저에 저장해 둔 값(마지막으로 고친 값)입니다.",
    screen: `화면에서 바꾼 값이 쓰입니다 — 마지막 변경: ${lastScreenEdit}` +
            " (이 브라우저에 저장됨)",
  }[settingsSource];
  // 같은 문장을 근무정보·근무인력 위에 두 번 적지 않는다(2026-10-31 검토 사소). 근무인력 위에는
  // 근무인력 칸을 고쳤을 때만 그 변경을 적고, 평소엔 "위와 같음" 한 토막만.
  const src = $("#settingsSource");
  if (src) { src.textContent = text; src.classList.toggle("screen", settingsSource === "screen"); }
  const ms = $("#minStaffSource");
  if (ms) {
    const msEdited = settingsSource === "screen" && lastScreenEdit.startsWith("근무인력");
    ms.textContent = msEdited ? text : "근무인력도 위 근무정보와 같이 화면 값이 쓰입니다(이 브라우저에 저장).";
    ms.classList.toggle("screen", msEdited);
  }
  renderStaffSummary();
  renderFormSummaries();
}
// 근무정보·근무인력 머리줄의 값 요약과, 생성 버튼 위 한 줄. 접혀 있어도 "지금 어떤 값으로 만드는지"가 보여야 한다 —
// 파일을 올리면 설정도 따라올 거라 믿고 화면 값을 안 본 채 생성한 사고가 있었다(연속근무제한 2).
function renderFormSummaries() {
  const val = (id) => { const el = document.getElementById(id); return el && el.value !== "" ? el.value : "–"; };
  const info = $("#infoSum");
  if (info) {
    const ward = ($("#f_ward") && $("#f_ward").value.trim()) || "";
    info.textContent = `${ward ? ward + " · " : ""}${val("f_year")}년 ${val("f_month")}월 · 월 최대야간 ${val("f_maxnights")} · ` +
      `연속근무제한 ${val("f_maxconsecutive")} · 야간목표 ${val("f_nightquota_low")}~${val("f_nightquota_high")}`;
  }
  const ms = $("#msSum");
  if (ms) {
    const wk = minStaffWeekdayExpanded ? "요일별" : ["D", "E", "N"].map(k => `${k}${val(`ms_${k}_weekday`)}`).join("·");
    const sat = ["D", "E", "N"].map(k => `${k}${val(`ms_${k}_saturday`)}`).join("·");
    const sun = ["D", "E", "N"].map(k => `${k}${val(`ms_${k}_sunday_holiday`)}`).join("·");
    const mix = PRN_MIX_CODES.filter(c => Number(val(`pm_${c}`)) > 0).map(c => `${c} ${val(`pm_${c}`)}`).join("·");
    ms.textContent = `평일 ${wk} · 토 ${sat} · 공휴일 ${sun}${mix ? ` · prn 구성 ${mix}` : ""}`;
  }
}
document.getElementById("intake")?.addEventListener("input", () => renderFormSummaries());
document.getElementById("intake")?.addEventListener("change", () => renderFormSummaries());
function noteScreenEdit(el) {
  const label = fieldLabel(el);
  if (!label) return;
  const v = (el.value ?? "").toString().trim();
  lastScreenEdit = `${label} → ${v === "" ? "(빈칸)" : v}`;
  settingsSource = "screen";
  renderSourceBadges();
  showToast(`${lastScreenEdit}: 화면에서 바꾼 값이 쓰입니다` +
            " (이 브라우저에 저장됨)");
}
document.querySelector(".info-section")?.addEventListener("change", (ev) => {
  const el = ev.target;
  if (!(el instanceof HTMLInputElement)) return;   // 연월(select)은 아래에서 따로 말한다
  noteScreenEdit(el);
});

function updateTeamBCount() {
  const n = teamBNamesFromForm().length;
  $("#teamBCount").textContent = n ? `${n}명` : "";
}
// B팀(신입) 명단도 일반 명단과 같은 순서로 정한다 — 입력①(이번 달) > 입력②(지난달) > 예제 값을 쓰는 중이면 샘플 B팀 > 기본값(관리자
// 모드의 문의 값. 그 밖에는 비어 있다). 샘플 B팀은 예제 값을 쓸 때만이다 — 파일을 올린 병동의 출력에 '이름40'이 실려 나가면 안 된다.
// null = 그 파일이 없다(또는 B팀을 알 수 없는 파일이다), [] = 그 파일에 B팀이 0명이다. 둘을 가르지 않으면 "0명"이 "말 없음"으로
// 읽힌다: 예전엔 두 업로드가 같은 칸(#f_team_b)을 '이름이 있을 때만' 덮어써서, B팀을 지운 입력①로 바꿔 올려도 지난 파일의
// 신입이 남고, 이번 달 입력① 뒤에 지난달 입력②를 올리면 지난달 신입으로 덮였고, 입력②를 빼도 그 파일의 신입이 남았다 —
// 그 이름들이 출력①②에 그대로 나가 다음 달 입력으로 이어졌다(GPT 시나리오 검증 SC-01, 2026-11-14).
let teamBOfWanted = null, teamBOfAnnual = null, teamBBase = [];
function applyTeamB() {
  const pick = teamBOfWanted !== null ? teamBOfWanted : teamBOfAnnual !== null ? teamBOfAnnual : sampleOn() ? sampleTeamB : teamBBase;
  $("#f_team_b").value = pick.join("\n");
  updateTeamBCount();
}
function teamBNamesFromForm() {
  return $("#f_team_b").value.split("\n").map(s => s.trim()).filter(Boolean);
}
$("#f_team_b").oninput = updateTeamBCount;

function updateAdvancedTrackCount() {
  const n = advancedTrackFromForm().length;
  $("#advancedTrackCount").textContent = n ? `${n}명` : "";
}
function advancedTrackFromForm() {
  return $("#f_advanced_track").value.split("\n").map(s => s.trim()).filter(Boolean);
}
$("#f_advanced_track").oninput = updateAdvancedTrackCount;

// 최소인력 칸을 '있는 그대로' 읽는다 — 빈칸이나 소수를 다른 정수로 바꾸지 않는다.
// 예전엔 parseInt(값 || "0")이라 D를 지우면 0명, E에 1.9를 적으면 1명이 됐다. 인원 기준을
// 낮춰놓고도 "입력 기준을 모두 지켰습니다"라는 결과가 나오는 게 이 앱에서 제일 나쁜 종류의
// 실패다. 못 읽는 값은 고쳐 읽지 말고 어느 칸이 왜 문제인지 말하고 멈춘다.
let minStaffErrors = [];
// 어느 칸(요소 id)이 비었는지도 따로 적는다 — 생성 버튼 아래 안내를 "근무인력 표 15칸·근무정보
// 4칸이 비어 있습니다" 한 줄로 줄이고 첫 빈 칸으로 포커스를 보내려면 글자가 아니라 칸이 필요하다.
let minStaffEmptyFields = [];
function readMinStaffCell(id, label) {
  const el = document.getElementById(id);
  const raw = (el ? el.value : "").trim();
  if (raw === "") {
    minStaffErrors.push(`${label} 칸이 비어 있습니다`);
    minStaffEmptyFields.push({ id, label });
    return 0;
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    minStaffErrors.push(`${label} 칸의 "${raw}"을(를) 숫자로 읽을 수 없습니다`);
    return 0;
  }
  if (!Number.isInteger(n)) {
    minStaffErrors.push(`${label} 칸의 ${raw}은(는) 정수가 아닙니다 — 사람 수는 소수일 수 없습니다`);
    return 0;
  }
  if (n < 0) {
    minStaffErrors.push(`${label} 칸의 ${raw}은(는) 0보다 작습니다`);
    return 0;
  }
  return n;
}

// 연속근무제한은 3 이상만 받는다(워커 _validate_params와 같은 하한). 2 이하면 주간 블록
// 3~4일(H6-1)과 동시에 지킬 수 없어, 오류 없이 전원이 '근무 2일·쉼 1일'로 끊긴 근무표가
// 나온다 — 실제로 그렇게 만든 12월 근무표가 파트장에게 갔다. 칸 이름만 보고 '야간 연속
// 2일' 같은 뜻으로 넣기 쉬워서, 생성 전에 이유를 말하며 멈춘다.
const MIN_CONSECUTIVE_LIMIT = 3;
function readConsecutiveLimit() {
  const before = minStaffErrors.length;
  const n = readMinStaffCell("f_maxconsecutive", "연속근무제한");
  if (minStaffErrors.length === before && n < MIN_CONSECUTIVE_LIMIT) {
    minStaffErrors.push(`연속근무제한 칸의 ${n}은(는) ${MIN_CONSECUTIVE_LIMIT}보다 작습니다 — ` +
      "2 이하면 주간 블록 3~4일(H6-1)을 지킬 수 없어 모든 근무가 2일씩 끊기고 최소인력도 모자랍니다(보통은 5)");
  }
  return n;
}

// prn 시간 구성 — [["8A",1],["9A",1]]처럼 0보다 큰 것만, 8A → 9A → 10A 순서(그날 prn이 적으면 앞부터 채운다).
// 빈 칸은 0(이 칸은 선택 사항이라 근무인력 표와 달리 비워도 된다). 못 읽는 값은 minStaffErrors로 생성을 막는다.
function readPrnMix() {
  const out = [];
  for (const code of PRN_MIX_CODES) {
    const el = document.getElementById(`pm_${code}`);
    if (!el || String(el.value).trim() === "") continue;
    const n = Number(el.value);
    if (!Number.isInteger(n) || n < 0) {
      minStaffErrors.push(`prn 시간 구성 ${code} 칸의 "${el.value}"은(는) 0 이상의 정수가 아닙니다`);
      continue;
    }
    if (n > 0) out.push([code, n]);
  }
  return out;
}
function fillPrnMix(mix) {
  const m = {};
  for (const [code, n] of (Array.isArray(mix) ? mix : Object.entries(mix || {}))) m[code] = n;
  for (const code of PRN_MIX_CODES) {
    const el = document.getElementById(`pm_${code}`);
    if (el) el.value = m[code] ? m[code] : "";
  }
}

function buildCfgFromForm() {
  const holidays = [...formHolidays];
  const subhol = [...formSubHolidays];
  const minStaff = {};
  minStaffErrors = [];
  minStaffEmptyFields = [];
  for (const [col, colLabel] of MIN_STAFF_COLS) {
    if (col === "weekday" && minStaffWeekdayExpanded) continue;
    minStaff[col] = {};
    for (const [key] of MIN_STAFF_ROWS) {
      minStaff[col][key] = readMinStaffCell(`ms_${key}_${col}`, `근무인력 ${colLabel} ${key}`);
    }
  }
  if (minStaffWeekdayExpanded) {
    // "weekday"는 하위호환 기본값으로 월요일 값을 채워 넣는다(백엔드가 이 키를
    // 항상 요구하고, weekday_by_dow를 모르는 옛 코드도 이 값으로 동작할 수 있게).
    minStaff.weekday = {};
    minStaff.weekday_by_dow = {};
    for (const [key] of MIN_STAFF_ROWS) {
      minStaff.weekday[key] = readMinStaffCell(`ms_${key}_weekday_0`, `근무인력 월요일 ${key}`);
    }
    for (const [dow, dowLabel] of MIN_STAFF_DOWS) {
      minStaff.weekday_by_dow[dow] = {};
      for (const [key] of MIN_STAFF_ROWS) {
        minStaff.weekday_by_dow[dow][key] =
          readMinStaffCell(`ms_${key}_weekday_${dow}`, `근무인력 ${dowLabel} ${key}`);
      }
    }
  }
  const nkCount = formStaff.filter(s => s.flags.includes("night_only")).length;
  const carry = {};
  for (const c of formCarryover) {
    if (!c.staff_id) continue;
    carry[c.staff_id] = {
      last_shift_type: c.last_shift_type, consecutive_work_days: c.consecutive_work_days,
      night_block_remaining_off: c.night_block_remaining_off,
      night_block_in_progress: c.trailing_night_count === 1,
      trailing_night_count: c.trailing_night_count,
    };
  }
  return {
    ward_id: $("#f_ward").value,
    year: parseInt($("#f_year").value, 10),
    month: parseInt($("#f_month").value, 10),
    staff: formStaff.map(s => ({ id: s.id, role: s.role, level: s.level,
                                 allowed_shifts: s.allowed, flags: s.flags })),
    params: {
      nk_count: nkCount, min_staff: minStaff,
      leader_8a_as_prn: false,  // 웹 UI에 없는 설정이라 항상 기본값
      // 비었을 때 조용히 기본값을 쓰지 않는다 — 칸을 지운 채 그대로 생성하면,
      // 우리 병동과 상관없는 숫자로 만든 근무표가 나온다.
      off_max_per_month: readMinStaffCell("f_maxnights", "월 최대야간"),
      max_consecutive_work: readConsecutiveLimit(),
      night_quota_low: readMinStaffCell("f_nightquota_low", "야간목표하한"),
      night_quota_high: readMinStaffCell("f_nightquota_high", "야간목표상한"),
      prn_mix: readPrnMix(),
      // 원티드 우선(기본 꺼짐) — 엔진 Params.wanted_first. cfg에 실어야 병렬 생성의 도우미 Worker까지 같은 값으로 돈다.
      wanted_first: !!($("#wantedFirstChk") && $("#wantedFirstChk").checked),
      holidays, substitute_holidays: subhol,
      advanced_track_staff: advancedTrackFromForm(),
      team_b_names: teamBNamesFromForm(),
    },
    prev_month_carryover: carry,
    requests: formRequests.filter(r => r.staff_id && r.date),
    wanted_transferred_in: wantedTransferredIn,
    wanted_transfer_in_dates: wantedTransferInDates,
  };
}

// ================================================================ 업로드 / 생성
// "업로드"·"양식(다운로드)" 둘 다 일부러 진짜 <button>으로 통일했다 — 삼성인터넷
// 등에서 헤더의 "프로그램 정보·사용법"(진짜 <button>)은 다크모드에서 색이 살아있는데
// <label>/<a>로 만들었던 이전 버전은 오히려 투명하게 보이는 문제가 있었다. <button>
// 끼리는 브라우저가 뭘 하든 최소한 서로 똑같이 처리되므로, 둘 다 <button>으로
// 맞추는 쪽이 "둘이 서로 다르게 보이는" 문제를 가장 확실하게 막는다.
// 파일 고르기를 연다 — 키보드(Enter)로 누른 것은 한 박자 늦춘다. 키를 누르는 그 순간에 열면 크롬이 가끔 무시한다(점검기 실측: Enter
// 20번 중 17번만 열렸고, 늦추면 40번 다 열린다 — 관리자 모드의 '문의 파일 열기'에서 먼저 겪은 것과 같은 일이다). 눌렀는데 아무 일도
// 없으면 PC에서 키보드로 쓰는 사람은 고장으로 안다. 마우스·손가락으로 누른 것(detail ≥ 1)은 그 자리에서 연다 — 늦추면 사파리가 막는다.
function openFileInput(input, ev) {
  const e = ev || window.event;
  const open = () => input.click();
  if (e && e.type === "click" && e.detail === 0) setTimeout(open, 0); else open();
}
document.querySelectorAll(".upload-btn[data-target]").forEach(btn => {
  btn.onclick = (e) => openFileInput($("#" + btn.dataset.target), e);
});

// ---------------------------------------------------------------- 파일을 끌어다 놓기(PC)
// PC에서는 탐색기의 파일을 화면에 끌어다 놓는 사람이 많다. 받는 곳이 없으면 브라우저가 그 파일을 '연다' — 엑셀이면 같은 파일이
// 다운로드 줄에 하나 더 생기고(올라간 줄 안다), PDF·그림·글자 파일이면 **앱 화면이 그 파일로 바뀌어** 만들던 표가 사라진다
// (배포 전 PC 점검 2026-11-24). 그래서 입력①·② 칸 위에 놓으면 '업로드' 단추로 고른 것과 같은 길로 올리고(숨은 파일 칸에 넣고
// change를 알린다 — 읽기·반려·안내가 전부 그 길 하나다), 다른 곳에 놓으면 아무것도 열지 않고 어디에 놓는지만 알린다.
function dragHasFiles(e) {
  const t = e.dataTransfer && e.dataTransfer.types;
  return !!t && Array.from(t).includes("Files");
}
function dropSlot(el) {
  const item = el && el.closest ? el.closest(".upload-item") : null;
  return item && item.querySelector('input[type="file"]') ? item : null;
}
function markDropSlot(item) {
  document.querySelectorAll(".upload-item.drop-on").forEach(n => { if (n !== item) n.classList.remove("drop-on"); });
  if (item) item.classList.add("drop-on");
}
window.addEventListener("dragover", (e) => {
  if (!dragHasFiles(e)) return;
  e.preventDefault();
  const item = dropSlot(e.target);
  e.dataTransfer.dropEffect = item ? "copy" : "none";
  markDropSlot(item);
});
window.addEventListener("dragleave", (e) => { if (!e.relatedTarget) markDropSlot(null); });
window.addEventListener("drop", (e) => {
  if (!dragHasFiles(e)) return;
  e.preventDefault();
  markDropSlot(null);
  const item = dropSlot(e.target);
  const files = e.dataTransfer.files;
  if (!item) {
    showToast("파일은 입력 화면의 입력① · 입력② 칸 위에 놓아 주세요 — 엑셀에서 고친 근무표는 '엑셀 수정본 되올리기' 단추로 올립니다");
    return;
  }
  if (!files || !files.length) return;
  if (files.length > 1) { showToast("파일은 한 번에 하나씩 놓아 주세요", true); return; }
  const input = item.querySelector('input[type="file"]');
  try { input.files = files; } catch (_) { showToast("이 브라우저에서는 끌어다 놓기로 올릴 수 없습니다 — '업로드' 단추를 눌러 주세요", true); return; }
  input.dispatchEvent(new Event("change", { bubbles: true }));
});

// ---------------------------------------------------------------- 입력② 예시 — 화면 연월에 맞는 파일을 내준다
// 입력②는 '만드는 달의 바로 전달까지' 이어진 연간근무표여야 이월정보를 쓴다. 예시가 2026년 8월분 하나뿐이던 때에는 12월
// 화면에서 받아 그대로 올리면 "11월이 이어져 있지 않다"는 경고가 떴다. 달마다 한 개씩 미리 만들어 두고(사용자 2026-11-13:
// "미래 1년치 만들어 놓고 그 달에 맞게 각각 바꿔 줘") 화면이 12월이면 11월까지의 예시를 준다 — 받아서 그대로 올리면 이어진다.
// 파일은 tools/make_input2_examples.py가 앱과 같은 길(입력② → 생성 → 출력②)로 한 달씩 실제로 만들어 이은 것이다.
// 범위(첫 달·끝 달 = 파일의 마지막 달)는 templates/의 파일과 같아야 한다 — tests/test_pyodide_sync.py가 대조한다.
// 범위 밖의 달에는 가장 가까운 예시가 나가고(이름에 몇 월분인지 있다), 올리면 renderStaffTableYmNote가 알린다.
const INPUT2_EXAMPLES = { first: [2026, 8], last: [2027, 12] };
function input2ExampleFor(y, mo) {
  const key = ([a, b]) => a * 12 + b;
  let want = (y > 0 && mo >= 1 && mo <= 12) ? (mo === 1 ? [y - 1, 12] : [y, mo - 1]) : INPUT2_EXAMPLES.first;
  let exact = y > 0 && mo >= 1 && mo <= 12;
  if (key(want) < key(INPUT2_EXAMPLES.first)) { want = INPUT2_EXAMPLES.first; exact = false; }
  if (key(want) > key(INPUT2_EXAMPLES.last)) { want = INPUT2_EXAMPLES.last; exact = false; }
  const ym = `${want[0]}-${String(want[1]).padStart(2, "0")}`;
  // 2026-08은 예전부터 있던 고정 예시다(테스트·도구가 그 이름으로 쓴다) — 받는 이름만 다른 달과 같은 꼴로 맞춘다.
  return { y: want[0], m: want[1], exact, name: `입력2_연간근무표_예시_${ym}.xlsx`,
           file: ym === "2026-08" ? "templates/annual_2026-08.xlsx" : `templates/annual_example_${ym}.xlsx` };
}
$("#staffTableExampleBtn").onclick = async () => {
  const y = parseInt($("#f_year").value, 10), mo = parseInt($("#f_month").value, 10);
  const ex = input2ExampleFor(y, mo);
  let got = ex, ok = await downloadAppFile(ex.file, ex.name);
  // 그 달 예시를 못 받으면(오프라인 — 달별 예시는 처음 누를 때 받는다) 늘 기기에 있는 2026년 8월분으로 물러선다.
  if (!ok && (ex.y !== 2026 || ex.m !== 8)) { got = { ...input2ExampleFor(2026, 9), exact: false }; ok = await downloadAppFile(got.file, got.name); }
  if (!ok) { showToast("예시 파일을 받지 못했습니다 — 로그인이 끊겼거나 네트워크 문제일 수 있습니다. 새로 고친 뒤 다시 눌러 주세요", true); return; }
  showToast(got.exact
    ? `${got.y}년 ${got.m}월까지의 예시를 받았습니다 — ${y}년 ${mo}월 근무표를 만들 때 입력②로 올리는 파일입니다`
    // 예전 문구는 "… 그대로 올리면 이월정보 없이 만들어집니다"였다. 2026-11-23부터는 화면 연월의 바로 전달까지가 아닌 입력②를
    // 올리면 만들지 않는다(이어지지 않는 이월을 말없이 버리지 않게) — 문구만 옛 동작을 말하고 있었다.
    : `화면 연월에 맞는 예시가 없어 ${got.y}년 ${got.m}월까지의 예시를 받았습니다 — 이 파일은 ` +
      `${got.m === 12 ? got.y + 1 : got.y}년 ${got.m === 12 ? 1 : got.m + 1}월 근무표를 만들 때만 입력②로 쓸 수 있습니다`, !got.exact);
};

// 예제 값을 쓰는 중인가 — 올린 파일이 하나도 없고(입력①도 ②도), 관리자 모드도 아닐 때만이다. 입력②는 읽는 즉시 prevRosterNames·
// staffOfAnnual이 차고 staffTableLoaded는 한 박자 뒤(Worker에 물어본 뒤)에 차므로 셋을 다 본다.
function sampleOn() {
  return !VOC_VIEW && !staffOfVoc.length && wantedSource !== "file" && !staffOfWanted.length &&
         !staffOfAnnual.length && !prevRosterNames.length && !staffTableLoaded && staffOfSample.length > 0;
}
// 예제 신청을 그 상태에 맞춘다 — 예제 값을 쓰게 되면 싣고(화면 연월의 날짜로), 파일이 하나라도 올라오면 걷어낸다.
// force: 예제 신청 원본을 방금 새로 받았으니 이미 실려 있어도 다시 싣는다.
function syncSampleRequests(force) {
  const on = sampleOn();
  if (on && (force || wantedSource !== "sample")) {
    wantedRequestsRaw = sampleRequestsRaw.map(r => ({ ...r }));
    wantedYM = sampleYM ? { ...sampleYM } : null;
    wantedSource = "sample";
    wantedActiveTag = "";
    wantedTransferredIn = []; wantedTransferInDatesRaw = {};
    rebaseWantedToScreen();
  } else if (!on && wantedSource === "sample") {
    wantedRequestsRaw = []; wantedDropped = []; wantedYM = null; wantedSource = null; formRequests = [];
  }
}
// 예제 신청 원본 — 처음 열 때 화면 연월로 한 번 받는다. 그 뒤 화면 연월을 바꾸면 날짜의 '일'만 살려 그 달로 옮긴다(입력①과 같은 길).
async function loadSampleRequests() {
  const s = screenYM();
  try {
    const data = await api("/api/sample_requests", { method: "POST", body: JSON.stringify({ year: s.year, month: s.month }) });
    if (!data || !Array.isArray(data.requests)) return;
    sampleRequestsRaw = data.requests.map(r => ({ ...r, priority: 1 }));
    sampleYM = { year: data.year, month: data.month };
    syncSampleRequests(true);     // 받는 사이에 파일을 올렸으면 아무것도 하지 않는다(sampleOn이 거짓)
    renderStaffSummary();
    renderStaffTableSummary();
    renderSourceBadges();
    updateClearButtons();
  } catch (e) { /* 예제 신청은 없어도 된다 — 명단·설정만으로 만들어진다 */ }
}
// 예제 값이라는 안내는 두 파일 칸의 단추 아래 줄에 떠 있다(renderStaffSummary · renderStaffTableSummary — 예제 값을 쓰는 동안 내내
// 보인다. 토스트가 아니다: 몇 초 뒤 사라지면 예제인 줄 모르고 만든다). 파일 칸 위에 따로 있던 노란 상자(#sampleNote)는 뺐다
// (사용자 2026-11-25: "전체 공지 빼고 입력2 밑에도 써 줘" — 같은 말이 상자와 입력① 아래에 두 번 있었고, 입력② 아래에는 없었다).

// 실제로 쓸 인원 명단을 한 곳에서 정한다 — 입력①(이번 달 명단) > 입력②(지난달 명단) > 예제 값(올린 파일이 하나도 없을 때만) >
// 관리자 모드의 문의 명단. 어느 것도 없으면 빈 명단이고 그때는 생성이 막힌다.
// 파일을 올리거나 반영을 해제할 때마다 이 함수만 부르면 되고, 그래서 업로드 순서에 따라 상태가 꼬이지 않는다.
function recomputeStaff() {
  staffFromWanted = staffOfWanted.length > 0;
  syncSampleRequests();
  formStaff = staffFromWanted ? staffOfWanted
            : staffOfAnnual.length ? staffOfAnnual
            : sampleOn() ? staffOfSample : staffOfVoc;
  if (formStaff.length) document.querySelectorAll('.gen-error[data-kind="nofile"]').forEach(n => n.remove());
  renderStaffSummary();
  renderStaffTableSummary();   // 예제 값을 쓰는지에 따라 입력② 아래 줄도 바뀐다
  renderRosterDiff();
}

// 입력①(이번 달 명단)와 입력②(지난달 명단)을 대조해 전입·전출을 화면에 명시한다.
// 둘 다 올라와 있을 때만 의미가 있다(한쪽만 있으면 비교 대상이 없음).
// 이름이 비슷한 전입·전출 짝 — 같은 사람의 표기만 다른 것(띄어쓰기·괄호 구분)이거나 한 글자 오타일 수 있다.
// 그대로 만들면 그 사람이 '전출 1명 + 전입 1명'이 되어 잔휴·연속근무·야간 이력이 끊긴 표가 오류 없이 나온다.
const VOC_ALIAS_NAME = /^직원\d{3,}\p{L}$/u;      // bridge.py _VocAnon이 만드는 가명 — 직원 + 줄 번호 + 이름 끝 글자
function similarNamePairs(incoming, outgoing) {
  const norm = (n) => String(n).normalize("NFC").replace(/[(（][^)）]*[)）]/g, "").replace(/\s+/g, "").toLowerCase();
  const oneOff = (a, b) => {
    if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 3) return false;
    let i = 0, j = 0, diff = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++diff > 1) return false;
      if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
    }
    return diff + (a.length - i) + (b.length - j) <= 1;
  };
  const pairs = [];
  for (const a of incoming) for (const b of outgoing) {
    const na = norm(a), nb = norm(b);
    // 가명끼리는 견주지 않는다 — 문의 파일의 가명(직원001수 · 직원002수)은 번호 한 자리만 다른 것이 보통이라, 관리자 모드로 연 화면에
    // '한 글자 차이' 경고가 거짓으로 뜬다(2026-12-20 — 그 전의 가명은 두 자리 이상 다르게 만들었다). 진짜로 비슷했던 짝은 문의 파일에 따로 적혀 온다.
    if (VOC_ALIAS_NAME.test(a) && VOC_ALIAS_NAME.test(b)) continue;
    if (na && (na === nb || oneOff(na, nb))) pairs.push([a, b]);
  }
  return pairs;
}
let rosterWarnKey = "";      // 같은 경고를 다시 그릴 때마다 토스트로 또 띄우지 않게
function rosterWarnToast(key, msg) {
  if (key === rosterWarnKey) return;
  rosterWarnKey = key;
  if (key) showToast(msg, true);
}
function renderRosterDiff() {
  const box = $("#rosterDiff");
  if (!box) return;
  // 입력②만 올린 경우 — 이번 달 명단을 줄 입력①이 없다. 말없이 넘어가면 지난달 명단으로 표가 나온다.
  if (!staffFromWanted && prevRosterNames.length) {
    const how = staffOfAnnual.length
      ? `입력②의 명단 ${staffOfAnnual.length}명으로 만듭니다`
      : "올린 입력②로는 명단을 정할 수 없습니다 — 입력①을 올려야 근무표를 만들 수 있습니다";
    box.style.display = "";
    box.className = "roster-diff";
    box.innerHTML = `<div><b>⚠ 입력①(원티드표)이 없습니다</b> — ${how}.`
      + `<span class="hint"> 이번 달 명단과 원티드 신청을 넣으려면 입력①을 올려 주세요.</span></div>`;
    rosterWarnToast("only2:" + staffOfAnnual.length, `입력①(원티드표)이 없습니다 — ${how}`);
    return;
  }
  if (!staffFromWanted || !prevRosterNames.length) {
    box.style.display = "none";
    box.innerHTML = "";
    rosterWarnToast("", "");
    return;
  }
  const prev = new Set(prevRosterNames);
  const cur = new Set(formStaff.map(s => s.id));
  const incoming = formStaff.map(s => s.id).filter(n => !prev.has(n));
  const outgoing = prevRosterNames.filter(n => !cur.has(n));
  // 전 병동 기록을 가져온 전입자는 입력②에도 행이 있어 차집합에 안 잡힌다 — 따로 센다.
  const withHistory = transferredInNames.filter(n => cur.has(n));
  if (!incoming.length && !outgoing.length && !withHistory.length) {
    box.style.display = "";
    box.className = "roster-diff same";
    box.innerHTML = `✓ 인원 변동 없음 — 입력①·② 명단 ${cur.size}명이 모두 일치합니다.`;
    rosterWarnToast("", "");
    return;
  }
  // 겹치는 이름이 하나도 없으면 전입·전출 수십 명을 나열하는 대신 그 진단 하나만 말한다 —
  // 다른 병동의 입력②를 올린 경우가 대부분이고, 이름 목록은 그 사실을 가린다(리뷰 F-11).
  if (prev.size && cur.size && !formStaff.some(s => prev.has(s.id))) {
    box.style.display = "";
    box.className = "roster-diff";
    box.innerHTML = `<div><b>⚠ 입력①과 입력②의 명단이 하나도 겹치지 않습니다</b>`
      + ` (입력① ${cur.size}명 · 입력② ${prev.size}명)`
      + `<span class="hint"> — 다른 병동의 연간근무표가 아닌지 확인해주세요. 같은 병동이 맞다면 이름 표기(띄어쓰기·(A) 같은 구분)를 두 파일에서 같게 맞춰주세요.</span></div>`;
    rosterWarnToast("none:" + cur.size + ":" + prev.size, "입력①과 입력②의 명단이 하나도 겹치지 않습니다 — 다른 병동의 파일이 아닌지 확인해 주세요");
    return;
  }
  let html = "";
  const similar = similarNamePairs(incoming, outgoing);
  if (incoming.length || outgoing.length) {
    html += `<div><b>⚠ 입력①과 입력②의 명단이 다릅니다 — 전입·전출로 처리합니다.</b>`
         +  `<span class="hint"> 명단의 기준은 입력①입니다.</span></div>`;
  }
  if (similar.length) {
    html += `<div><b>⚠ 이름이 비슷합니다 — 같은 사람이 아닌지 확인해 주세요:</b> `
         +  similar.map(([a, b]) => `${esc(a)}(입력①) ↔ ${esc(b)}(입력②)`).join(", ")
         +  `<span class="hint"> — 같은 사람이면 두 파일의 이름을 똑같이 맞춰 다시 올려 주세요. 그대로 만들면 이 사람의 잔휴·연속근무·야간 이력이 끊깁니다.</span></div>`;
  }
  if (incoming.length) {
    html += `<div><b>전입 ${incoming.length}명</b> (입력①에만 있음): ${incoming.map(esc).join(", ")}`
         +  `<span class="hint"> — 이월정보(잔휴·연속근무)가 없습니다. 전 병동 근무기록이 있으면 입력②에 행을 추가하고 비고에 '전입'이라 적어 붙여넣으세요. 이름 오타라면 입력①·②를 같게 맞춰주세요.</span></div>`;
  }
  if (withHistory.length) {
    html += `<div><b>전입(이력 반영) ${withHistory.length}명</b>: ${withHistory.map(esc).join(", ")}`
         +  `<span class="hint"> — 붙여넣은 전 병동 기록으로 이월정보·야간 형평성을 계산합니다. 부서 누적 실적은 이번 달부터 0에서 시작합니다.</span></div>`;
  }
  if (outgoing.length) {
    html += `<div><b>전출 ${outgoing.length}명</b> (입력②에만 있음): ${outgoing.map(esc).join(", ")}`
         +  `<span class="hint"> — 이번 달 배정에서 빠지고, 누적 이력은 연간근무표에 보존됩니다.</span></div>`;
  }
  box.style.display = "";
  box.className = "roster-diff";
  box.innerHTML = html;
  if (incoming.length || outgoing.length) {
    rosterWarnToast("diff:" + incoming.join(",") + "|" + outgoing.join(","),
      `입력①과 입력②의 명단이 다릅니다 — 전입 ${incoming.length}명 · 전출 ${outgoing.length}명으로 처리합니다`
      + (similar.length ? `\n이름이 비슷한 사람이 있습니다(${similar.map(([a, b]) => `${a} ↔ ${b}`).join(", ")}) — 같은 사람이 아닌지 확인해 주세요` : ""));
  } else rosterWarnToast("", "");
}

// 업로드 결과 메시지는 세 단계다 — 섞어 보여주면 파트장은 "지금 뭘 해야 하지"에 답을
// 얻지 못한다. 고쳐야 하는지, 봐두기만 하면 되는지가 안 보이기 때문이다.
//   ✔ 안내(초록) "이해했고, 다음엔 이렇게 써주세요"  → 뜻대로 반영됨. 할 일 없음.
//   ? 확인(노랑) "이건 무슨 의미인가요"             → 못 읽어 그 칸만 빠짐. 고치면 반영.
//   ✕ 오류(빨강) "이게 틀렸어요"                   → 파일을 못 씀(기존 오류 경로).
// 토스트가 아니라 칸 아래에 남긴다 — 토스트는 사라져서 표준 표기를 다시 볼 수 없다.
function renderUploadMessages(statusEl, data) {
  const host = statusEl.parentElement;
  // 다시 올리면 지난번 것이 남아 쌓인다 — 먼저 지운다.
  host.querySelectorAll(".upload-notice, .upload-unclear").forEach(n => n.remove());
  let after = statusEl;
  const add = (cls, mark, text) => {
    const p = document.createElement("p");
    p.className = "hint " + cls;
    p.textContent = mark + " " + text;
    after.insertAdjacentElement("afterend", p);
    after = p;
  };
  if (data.unclear) add("upload-unclear", "\u26A0", data.unclear);
  if (data.notice) add("upload-notice", "\u2714", data.notice);
}

$("#monthInput").onchange = async () => {
  const el = $("#monthInput");
  const f = el.files[0];
  // 같은 파일을 고쳐서 다시 올리는 일이 잦다 — 값을 비워두지 않으면 onchange가
  // 안 걸려 "올렸는데 아무 일도 안 일어난다"가 된다.
  el.value = "";
  if (f) await applyUploadedMonth(f);
};

// 읽는 중인 입력 파일(입력①②) — 다 읽기 전에 '근무표 생성'을 누르면 runGenerate가 이것들이 끝나기를 기다린다.
// 예전(파일 없이도 샘플로 만들어지던 때)에는 그 틈에 누르면 앞서 있던 명단으로 그냥 만들어졌고, 2026-11-24부터는
// "입력 파일이 없습니다"가 떴다가 파일이 반영되는 순간 사라져 — 눌렀는데 표도 안내도 없이 아무 일도 안 일어난 것처럼 보였다.
const inflightUploads = new Set();
function trackUpload(p) {
  inflightUploads.add(p);
  p.catch(() => {}).then(() => inflightUploads.delete(p));
  return p;
}
$("#wantedInput").onchange = async () => {
  const f = $("#wantedInput").files[0];
  if (!f) return;
  try { await trackUpload(handleWantedFile(f)); } finally { $("#wantedInput").value = ""; }
};

// 입력① 파일 하나를 읽어 화면 상태에 반영한다. 파일 칸(onchange)이 부른다 — 올린 파일을 반영하는 길은 이 함수 하나로 둔다
// (둘로 적으면 한쪽만 고쳐지는 것이 이 저장소의 반복 사고다. 예전엔 '직전 근무표 복원'도 이 길을 썼다 — 2026-11-13에 뺐다).
async function handleWantedFile(f) {
  const statusEl = $("#wantedStatus");
  try {
    const data = await apiUpload("/api/upload_wanted", f);
    // 만드는 달은 **화면 연월**이다(사용자 결정, 2026-10-29). 파일 제목의 연월은 참고일 뿐이고,
    // 다르면 화면이 그 사실을 또렷이 알리고 파일의 신청은 날짜(일)만 보고 화면 달에 적용한다.
    // 예전엔 반대로 화면을 파일에 맞췄는데, 파일 제목이 지난달 것인 채로 복붙한 원티드표가
    // 올라오면 화면 연월이 소리 없이 지난달로 돌아가 한 달 어긋난 근무표가 나올 수 있었다.
    wantedRequestsRaw = data.requests.map(r => ({ ...r, priority: 1 }));  // 이전 신청 목록을 통째로 대체
    // 이 파일에 인원 정보(직급·숙련도·가능근무·비고)가 있으면 항상 우선해서 덮어쓴다 —
    // 입력①은 '이번 달 명단(미래)'이라 명단의 최종 기준이다(병동인력표·연간근무표보다 항상 우선).
    // 전입·전입일은 입력①에서만 받을 수도 있다(입력②가 OCS 지난달 근무표면 그 파일에
    // 전입 칸이 아예 없다). 생성할 때 서버로 같이 넘긴다.
    wantedTransferredIn = data.transferred_in || [];
    wantedTransferInDatesRaw = data.transfer_in_dates || {};
    wantedYM = { year: data.year, month: data.month };
    wantedSource = "file";
    rebaseWantedToScreen();
    const staffUpdated = (data.staff || []).length > 0;
    if (staffUpdated) {
      staffOfWanted = data.staff.map(s => ({
        id: s.id, role: s.role, level: s.level,
        allowed: [...(s.allowed_shifts || [])], flags: [...(s.flags || [])],
      }));
    }
    // 명단을 주지 않은 입력①(신청만 읽힌 파일)이어도 다시 정한다 — 예제 값을 쓰던 중이면 예제 명단을 걷어내야 한다
    // (남의 병동 명단에 내 신청이 얹히면 안 된다).
    recomputeStaff();
    const teamB = data.team_b_names || [];
    // 명단을 준 입력①이면 그 파일의 B팀이 이번 달 B팀이다(0명이면 0명). 명단 없이 신청만 읽힌 파일은 B팀을 말하지 않은 것이다.
    if (staffUpdated || teamB.length) teamBOfWanted = [...teamB];
    applyTeamB();
    const unk = (data.unknown_marks || []).length;
    clearUploadError(statusEl);
    // 연월·인원·신청 수·B팀은 단추 아래 요약 줄(renderStaffSummary)이 말한다 — 같은 말을 한 번 더 적지 않는다.
    // 요약이 못 담는 것(명단은 못 읽고 신청만 읽었다, 인식 못 한 표시가 있다)이 있을 때만 여기 적는다.
    statusEl.textContent = (staffUpdated && !unk) ? "" :
      `${data.year}년 ${data.month}월 표에서 신청 ${formRequests.length}건` +
      (staffUpdated ? `, 인원 ${data.staff.length}명 인식` : " 인식") +
      (teamB.length ? `, B팀 ${teamB.length}명 인식` : "") +
      (unk ? ` (인식 못 한 표시 ${unk}개: ${data.unknown_marks.join(", ")})` : "");
    wantedActiveTag = `${data.year}년 ${data.month}월`;
    renderSourceBadges();
    updateClearButtons();
    // 관대하게 읽어준 값이 있으면 무엇을 무엇으로 읽었는지 칸 아래에 남긴다. 토스트는
    // 몇 초 뒤 사라져서, 표준 표기를 확인하려고 다시 볼 수가 없다.
    renderUploadMessages(statusEl, data);
    showToast(data.warning ||
      `원티드 ${formRequests.length}건${staffUpdated ? `, 인원 ${data.staff.length}명` : ""}` +
      `${teamB.length ? `, B팀 ${teamB.length}명` : ""}을 자동으로 채웠습니다`,
      !!data.warning);
    noteFirstUse("wanted");
  } catch (e) {
    // 업로드가 반려돼도(값은 그대로) 화면엔 오류 문구가 계속 남으므로, 지울 방법이
    // 있어야 한다. 반려됐다는 사실만 알려주면 "그럼 지금 뭐가 쓰이지?"에 답이 없다 —
    // 직전에 성공한 입력①이 살아 있으면 "이전 파일을 계속 씁니다"를 또렷이 적는다.
    // 예전엔 '반영 해제' 버튼 하나가 오류 지우기와 진짜 해제를 겸해서, 한 번 누르고
    // "해제했으니 비었겠지" 하고 생성하면 이전 파일로 만들어졌다(2026-10-31 검토 P4).
    showUploadError(statusEl, e);
    const active = wantedActiveSummary();
    if (active) statusEl.textContent += "\n⚠ 새 파일은 반영되지 않았습니다 — " + active;
    else if (sampleOn()) statusEl.textContent += "\n⚠ 새 파일은 반영되지 않았습니다 — 예제 값이 그대로 들어 있습니다(본인 병동 값이 아닙니다).";
    updateClearButtons();
  }
}

// 지금 실제로 쓰이고 있는 입력① 값을 한 줄로. 빈 문자열이면 활성 입력이 없다는 뜻.
function wantedActiveSummary() {
  if (wantedSource === "sample") return "";     // 예제 신청은 '이전에 올린 파일'이 아니다
  const parts = [];
  if (staffOfWanted.length) parts.push(`인원 ${staffOfWanted.length}명`);
  if (formRequests.length) parts.push(`신청 ${formRequests.length}건`);
  if (!parts.length) return "";
  return `이전에 올린 입력①${wantedActiveTag ? ` (${wantedActiveTag})` : ""}을 계속 씁니다 — ` +
         `${parts.join(", ")}. 이 값으로 근무표가 만들어집니다.`;
}
// 예제 신청은 치지 않는다 — 올린 것이 아니라서 '반영 해제'할 것도, 떠날 때 물을 것도 없다
function wantedActive() { return wantedSource !== "sample" && (staffOfWanted.length > 0 || formRequests.length > 0 || !!wantedYM); }

// 입력①·② 아래의 해제 버튼 — 상태에 따라 이름이 달라진다. 오류 상태에서 이전 파일이
// 살아 있으면 "오류 지우기(이전 파일 유지)"와 "이전 파일도 해제" 두 버튼, 오류만 있고
// 이전 파일이 없으면 "오류 지우기", 정상 반영 상태면 "반영 해제" 하나다. 버튼 이름이
// 하는 일과 같아야 "해제했으니 비었겠지"가 안 생긴다.
function updateClearButtons() {
  const spec = [
    ["#wantedStatus", "#wantedClearBtn", "#wantedClearAllBtn", wantedActive()],
    ["#staffTableStatus", "#staffTableClearBtn", "#staffTableClearAllBtn", staffTableLoaded],
  ];
  for (const [statusSel, clearSel, allSel, active] of spec) {
    const statusEl = $(statusSel), clearBtn = $(clearSel), allBtn = $(allSel);
    if (!statusEl || !clearBtn) continue;
    const err = statusEl.classList.contains("upload-error");
    if (err) {
      clearBtn.textContent = active ? "오류 지우기(이전 파일 유지)" : "오류 지우기";
      clearBtn.style.display = "";
      if (allBtn) allBtn.style.display = active ? "" : "none";
    } else {
      // 정상 반영 상태의 '반영 해제'는 숨긴다(2026-11-10 사용자) — 다른 파일을 올리면 통째로 바뀌므로 따로 지울 일이
      // 드물고, 눌렀다가 명단·신청이 사라져 헷갈렸다. 오류 상태의 '오류 지우기'·'이전 파일도 해제'는 그대로 둔다.
      clearBtn.textContent = "반영 해제";
      clearBtn.style.display = "none";
      if (allBtn) allBtn.style.display = "none";
    }
  }
}
let staffTableLoaded = false;   // 입력②가 Worker에 반영돼 있는가(refreshStaffTableStatus가 갱신)
let staffTableLastDate = null;  // 반영된 입력②의 마지막 날짜('2026-08-31') — 화면 연월의 바로 전달인지 견준다

// 입력②는 '만드는 달의 바로 전달까지' 이어져 있어야 이월정보(잔휴·연속근무·야간 간격)를 쓴다. 어긋난 파일을 올리면
// 지금까지는 생성이 끝난 뒤에야 표 위 경고로 알았다 — 올린 자리에서, 연월을 바꿀 때마다 바로 알린다. 막지는 않는다
// (이월 없이 만들 수는 있다 — 처음 쓰는 달과 같다).
// 올린 입력②가 화면 연월의 바로 전달까지 이어졌는가 — true/false, 견줄 수 없으면(안 올렸거나 날짜를 모르면) null
function staffTableLinked() {
  const m = /^(\d{4})-(\d{2})/.exec(String(staffTableLastDate || ""));
  const y = parseInt($("#f_year").value, 10), mo = parseInt($("#f_month").value, 10);
  if (!staffTableLoaded || !m || !(y > 0) || !(mo >= 1 && mo <= 12)) return null;
  if (!(Number(m[1]) === (mo === 1 ? y - 1 : y) && Number(m[2]) === (mo === 1 ? 12 : mo - 1))) return false;
  // 전달이 맞아도 말일까지 이어져 있어야 이월정보를 쓴다(엔진 carryover_from_staff_table과 같은 기준) — 11월 29일에서 끝난
  // 파일은 생성 뒤에야 "이어져 있지 않아 반영되지 않았습니다"가 떴고, 올린 자리에서는 초록 ✓였다(2026-11-14 오입력 검증).
  const d = /^\d{4}-\d{2}-(\d{2})/.exec(String(staffTableLastDate));
  return !d || Number(d[1]) === new Date(Number(m[1]), Number(m[2]), 0).getDate();
}
function renderStaffTableYmNote() {
  const el = $("#staffTableYmNote");
  if (!el) return;
  if (staffTableLinked() !== false) { el.style.display = "none"; el.textContent = ""; renderStaffTableSummary(); return; }
  const m = /^(\d{4})-(\d{2})/.exec(String(staffTableLastDate));
  const y = parseInt($("#f_year").value, 10), mo = parseInt($("#f_month").value, 10);
  const pm = mo === 1 ? 12 : mo - 1;
  el.style.display = "";
  // 문제와 할 일만 짧게. 정상 상태의 '반영 해제' 단추는 숨겨져 있으므로(2026-11-10) 잘못 올린 파일을 빼는 단추를 여기 둔다 —
  // 한때 이 글이 "'반영 해제'하고 만드세요"라고 했는데 화면에 그 단추가 없었다.
  // 달만 견주면 전년도 같은 달 파일(2026년 11월까지인데 2027년 12월을 만든다)이 "11월 말일까지 이어져야"로 나왔다 —
  // 파일은 말일까지 다 들어 있고 틀린 것은 해였다(2026-11-23 독립 검증). 해와 달이 다 맞을 때만 '며칠까지만'을 말한다.
  const py = mo === 1 ? y - 1 : y;
  const sameMonth = Number(m[2]) === pm && Number(m[1]) === py, dd = /^\d{4}-\d{2}-(\d{2})/.exec(String(staffTableLastDate));
  el.innerHTML = (sameMonth && dd
      ? `⚠ <b>${pm}월 ${Number(dd[1])}일까지</b>만 들어 있는 근무표입니다 — ${pm}월 말일까지 이어져야 만들 수 있습니다(연속근무·야간 뒤 휴식을 이어받습니다). `
      : `⚠ <b>${Number(m[1])}년 ${Number(m[2])}월까지</b>의 근무표입니다 — ${y}년 ${mo}월의 바로 전달(${py}년 ${pm}월)이 아니라 이대로는 만들 수 없습니다. `) +
    `${py}년 ${pm}월분 출력②(없으면 OCS ${pm}월 근무표)로 다시 올리세요. 지난달 파일 없이 만들려면 이 파일을 빼세요. 써 보는 중이면 '예시(다운로드)'를 다시 받으면 맞는 예시가 옵니다. ` +
    `<button type="button" class="small note-btn" id="staffTableDropBtn">이 파일 빼기</button>`;
  $("#staffTableDropBtn").onclick = () => clearStaffTable();
  renderStaffTableSummary();
}

$("#wantedClearBtn").onclick = () => {
  const statusEl = $("#wantedStatus");
  if (statusEl.classList.contains("upload-error")) {
    // 오류 문구만 지운다. 여기서 화면을 텅 비우면 "새 파일도 실패했고 반영도 해제했다"고
    // 읽히는데 실제로는 직전에 성공한 파일이 그대로 살아 있다 — 사용자가 지웠다고 믿는
    // 명단·신청으로 근무표가 만들어진다. 그래서 남아 있는 값을 반드시 적어 보여준다.
    clearUploadError(statusEl);
    statusEl.textContent = wantedActiveSummary();
    updateClearButtons();
    return;
  }
  clearWanted();
};
// 오류 상태에서 "이전 파일도 해제" — 오류 문구와 이전 파일을 한 번에 걷어낸다.
$("#wantedClearAllBtn").onclick = () => { clearUploadError($("#wantedStatus")); clearWanted(); };

function clearWanted() {
  const statusEl = $("#wantedStatus");
  // 신청만 지우고 끝내면, 입력①이 채운 '명단'은 그대로 남아 해제했다고 생각한 명단으로
  // 계속 근무표가 만들어진다 — 신청·명단·B팀을 함께 되돌리고, 입력②(없으면 병동인력표)이
  // 준 명단으로 복원한다.
  formRequests = [];
  wantedRequestsRaw = [];
  wantedSource = null;
  wantedDropped = [];
  staffOfWanted = [];
  wantedActiveTag = "";
  wantedYM = null;
  wantedTransferredIn = [];
  wantedTransferInDates = {};
  wantedTransferInDatesRaw = {};
  recomputeStaff();
  teamBOfWanted = null;     // 명단과 같이 입력②(없으면 기본값)의 B팀으로 돌아간다
  applyTeamB();
  statusEl.textContent = sampleOn()
    ? "반영 해제했습니다 — 예제 값으로 돌아갔습니다(본인 파일을 넣어야 합니다)."
    : formStaff.length
    ? `반영 해제했습니다 — 명단은 입력②(${formStaff.length}명) 기준으로 돌아갔습니다.`
    : "반영 해제했습니다 — 입력 파일이 없습니다.";
  updateClearButtons();
  renderSourceBadges();
  showToast("입력① 반영을 해제했습니다");
}

async function refreshStaffTableStatus() {
  let s;
  try { s = await api("/api/staff_table_status"); } catch (e) { return; }
  const banner = $("#staffTableActive");
  // 예전엔 여기에 "⚠ 연간근무표 반영 중 — N명, YYYY-MM-DD까지…"를 띄웠다. 그런데 바로
  // 아래 '반영 해제' 옆 줄이 같은 내용을 더 자세히("명단은 입력①(40명) 기준 유지, 누적
  // 통계·이월정보만 반영 … 전월잔휴 40명분 확인") 보여줘서, 같은 말이 두 번 나왔다.
  // 노란 글씨가 두 줄 겹치면 정작 읽어야 할 쪽(못 읽은 값 안내)이 묻힌다.
  //
  // 반영 상태를 잊는 사고는 이 배너 없이도 막힌다 — 파일을 다시 읽어들이는 것은 워커
  // 메모리라 새로고침하면 사라지고(그때는 배너도 어차피 안 떴다), 반영 중일 때는 '반영
  // 해제' 버튼이 계속 보여서 그 자체가 상태 표시가 된다.
  banner.style.display = "none";
  // 반영 중이면 '반영 해제' 버튼이 계속 보여서 그 자체가 상태 표시가 된다(updateClearButtons).
  staffTableLoaded = !!s.loaded;
  staffTableLastDate = s.loaded ? (s.last_date || null) : null;
  staffTableInfo = s.loaded ? { staff_count: s.staff_count, annual_days: s.annual_days } : null;
  updateClearButtons();
  renderStaffTableYmNote();   // 요약 줄(renderStaffTableSummary)도 여기서 같이 다시 그린다
}

$("#staffTableClearBtn").onclick = async () => {
  const statusEl = $("#staffTableStatus");
  if (statusEl.classList.contains("upload-error")) {
    clearUploadError(statusEl);
    statusEl.textContent = staffTableLoaded ? "이전에 올린 입력②를 계속 씁니다 — 누적 통계·이월정보가 이 값으로 들어갑니다." : "";
    // 서버 쪽에 실제로 반영된 값이 없을 수도 있으니(업로드가 반려됐던 경우),
    // 진짜 상태를 다시 물어봐서 버튼을 그 상태에 맞게 되돌린다.
    await refreshStaffTableStatus();
    return;
  }
  await clearStaffTable();
};
$("#staffTableClearAllBtn").onclick = async () => { clearUploadError($("#staffTableStatus")); await clearStaffTable(); };

async function clearStaffTable() {
  const statusEl = $("#staffTableStatus");
  try {
    await api("/api/clear_staff_table", { method: "POST" });
    await refreshStaffTableStatus();
    prevRosterNames = [];
    transferredInNames = [];
    // 입력②가 준 명단도 같이 걷어낸다 — 안 그러면 해제한 파일의 명단이 그대로 남아
    // 병동인력표까지 해제해도 인원이 사라지지 않는다.
    staffOfAnnual = [];
    recomputeStaff();
    teamBOfAnnual = null;
    applyTeamB();
    statusEl.textContent = "반영 해제했습니다 — 이번 생성은 처음부터 시작합니다.";
    showToast("연간근무표 반영을 해제했습니다");
  } catch (e) {}
}

$("#staffTableInput").onchange = async () => {
  const f = $("#staffTableInput").files[0];
  if (!f) return;
  try { await trackUpload(handleStaffTableFile(f)); } finally { $("#staffTableInput").value = ""; }
};

// 입력② 파일 하나를 읽어 반영한다 — 반영하는 길은 이 함수 하나다(입력①과 같은 이유).
async function handleStaffTableFile(f) {
  const statusEl = $("#staffTableStatus");
  try {
    const data = await apiUpload("/api/upload_staff_table", f);
    // 입력②는 '지난달 실적(과거)'이다. 입력①(이번 달 명단, 미래)가 이미 명단을 채웠다면
    // 절대 덮어쓰지 않는다 — 덮어쓰면 이번 달 전입자가 조용히 사라진다. 이 경우 여기서
    // 읽은 명단은 전입·전출 대조용으로만 쓴다. 입력①이 아직 없을 때만 출발점으로 채운다.
    // 연간근무표가 아니라 OCS 지난달 근무표로 들어오면 직급·숙련도가 없어 명단으로는
    // 쓸 수 없다(반쪽짜리 명단이 화면을 덮으면 안 된다). 이름만 전출 대조에 쓴다.
    const fromPrevMonth = data.source === "prev_month";
    prevRosterNames = data.roster_names || (data.staff || []).map(s => s.id);
    transferredInNames = data.transferred_in || [];
    staffOfAnnual = (data.staff || []).map(s => ({
      id: s.id, role: s.role, level: s.level,
      allowed: [...(s.allowed_shifts || [])], flags: [...(s.flags || [])],
    }));
    recomputeStaff();
    const teamB = data.team_b_names || [];
    // 연간근무표는 B 구분란까지 들어 있는 파일이라 0명도 답이다. OCS 지난달 근무표는 B팀을 따로 적지 않으므로 이름이 있을 때만 받는다.
    teamBOfAnnual = (!fromPrevMonth || teamB.length) ? [...teamB] : null;
    applyTeamB();
    clearUploadError(statusEl);
    const stranded = (data.rows_after_summary || []);
    // 전월잔휴는 이번 달 오프 배분의 출발점이라, 비어 있으면 0으로 보고 진행하되
    // 반드시 눈에 띄게 알려준다 — 조용히 0이 되면 그 사람만 오프가 밀리는데
    // 근무표만 봐서는 원인을 찾을 수 없다. 막지는 않는다(파트장 판단에 맡김).
    const noBal = (data.off_balance_blank || []);
    // '잔휴'(엔진이 실제로 쓰는 값)와 '전월잔휴'(파트장이 OCS에서 옮겨 적는 칸)는
    // 다른 칸이라 따로 알려야 어느 칸을 채워야 할지 알 수 있다. 그리고 정상일 때도
    // 몇 명분을 읽었는지 한 줄 보여준다 — 아무 말이 없으면 확인이 된 건지 알 수 없다.
    const noPrev = fromPrevMonth ? [] : (data.prev_off_balance_missing || []);
    const prevColMissing = !fromPrevMonth && data.has_prev_off_balance_col === false;
    // 모르는 근무표기는 빈칸(=OFF)으로 읽힌다 — 조용히 넘어가면 그 사람의 연속근무일수·
    // 야간블록 이월이 틀어진 채로 다음 달이 만들어진다.
    const unknownCodes = data.unknown_grid_marks || [];
    renderUploadMessages(statusEl, data);
    // 평소의 긴 문장("명단은 입력① 기준 유지, 누적 통계·이월정보만 반영 (연간 근무표 n일치 포함), B팀 n명 인식, 전월잔휴 n명분
    // 확인")은 적지 않는다(사용자 2026-11-14: 불필요). 몇 월까지·몇 명·며칠치는 단추 아래 요약 줄이 말하고, 명단이 어긋나면
    // 아래 전입·전출 카드가 말한다. 여기 남기는 것은 **경고뿐**이다 — 전월잔휴가 비었다, 열이 없다, 못 읽은 표기·행이 있다.
    // 이것들까지 빼면 조용히 0으로 읽힌 채 근무표가 나간다.
    const warnText =
      (noBal.length
        ? ` — ⚠ 전월잔휴가 비어 있어 0으로 보고 진행합니다: ${noBal.length}명(${noBal.join(", ")}). 실제 잔휴가 있으면 파일의 '잔휴' 칸을 채워 다시 올려주세요.`
        : "") +
      (prevColMissing
        ? " — ⚠ 이 연간근무표에는 '전월잔휴' 열이 없습니다. 전원 0으로 보고 진행하니, 이번 달 출력②를 받아 그 칸을 채워 쓰시면 다음 달부터 이어집니다."
        : (noPrev.length
            ? ` — ⚠ '전월잔휴'가 비어 있는 ${noPrev.length}명(${noPrev.slice(0, 5).join(", ")}${noPrev.length > 5 ? " 외 " + (noPrev.length - 5) + "명" : ""})은 0으로 보고 진행합니다. 실제 값이 있으면 '전월잔휴' 칸에 적어 다시 올려주세요.`
            : "")) +
      (unknownCodes.length
        ? ` — ⚠ 인식 못 한 근무표기 ${unknownCodes.length}건(${unknownCodes.slice(0, 5).join(", ")}${unknownCodes.length > 5 ? " 외 " + (unknownCodes.length - 5) + "건" : ""})은 빈칸으로 읽었습니다. 이월정보(연속근무·야간블록)가 그만큼 달라질 수 있으니 표기를 확인해주세요.`
        : "") +
      (stranded.length
        ? ` — ⚠ 맨 아래 통계 줄 뒤의 행 ${stranded.length}건(${stranded.join(", ")})은 읽지 못했습니다. 사람 행은 통계 줄 위에 넣어주세요.`
        : "");
    // OCS 지난달 근무표로 올린 경우의 한 줄은 남긴다 — 누적 통계가 0에서 시작한다는 것은 요약 줄에 없는 사실이다.
    statusEl.textContent = [
      fromPrevMonth ? "OCS 지난달 근무표로 이월정보만 반영했습니다 — 누적 통계는 이번 달부터 0에서 시작합니다" : "",
      warnText.replace(/^ — /, ""),
    ].filter(Boolean).join(" — ");
    if (noBal.length) {
      showToast(`전월잔휴가 비어 있는 인원 ${noBal.length}명은 0으로 보고 진행합니다 — 확인해주세요`, true);
    }
    await refreshStaffTableStatus();
    showToast(fromPrevMonth
      ? "지난달 근무표에서 전월 이월정보를 불러왔습니다 (누적 통계는 이번 달부터 쌓입니다)"
      : (staffFromWanted
          ? "연간근무표에서 누적 통계·전월 이월정보를 불러왔습니다 (명단은 입력① 기준 유지)"
          : "연간근무표에서 인원 명단·누적 통계·전월 이월정보를 불러왔습니다"));
  } catch (e) {
    // 업로드가 반려돼도(값은 그대로) 화면엔 오류 문구가 계속 남으므로, 지울 방법이
    // 있어야 한다 — 입력①과 같은 두 버튼(오류 지우기 / 이전 파일도 해제).
    showUploadError(statusEl, e);
    if (staffTableLoaded) statusEl.textContent += "\n⚠ 새 파일은 반영되지 않았습니다 — 이전에 올린 입력②를 계속 씁니다.";
    updateClearButtons();
  }
}

// 생성/재생성은 인원이 빠듯한 달에 수십 초까지 걸릴 수 있다. 그동안 화면이 멈춘 것처럼
// 보이지 않도록 안내 오버레이를 띄운다(브라우저판은 Worker 덕분에 화면 자체는 안 멈춘다).
//
// 진행 게이지: 엔진이 진행률을 알려주지 않으므로(생성이 끝나야 응답이 온다) 실제
// 진행률이 아니라 "경과시간 vs 아래 기준 시간"으로 추정해서 보여준다. 대부분의
// 실사용 규모는 기준 시간 안에서 끝나 게이지가 자연스럽게 92%까지 차고, 인원이
// 빠듯해 기준을 넘기는 경우엔 92~98% 사이에서 천천히 계속 채워서 "멈춘 게 아니라
// 아직 계산 중"임을 보여준다(실제 100%는 응답이 와서 오버레이가 닫힐 때뿐).
//
// ⚠ 이 기준 시간은 게이지를 그리려고 두는 값일 뿐 엔진이 멈추는 기준이 아니다.
// 엔진은 '최대 3회 시도'로 멈춘다(generator.py의 generate_best) — 시간으로 멈추면
// 같은 입력이 기기에 따라 다른 근무표를 내기 때문이다. generate_best의 30초도
// 상한이 아니라 병리적 입력용 안전판이라 여기에 맞출 값이 아니다.
//
// 여유로운 달은 1회차에서 끝난다(브라우저 실측 1.2~3초). 그래서 기본값은 짧게 잡는다.
const GEN_TIME_BUDGET_SEC = 8;
// 인력이 빠듯한 달은 '시도 1회' 자체가 훨씬 오래 걸린다. 브라우저에서 직접 잰 값:
// 여유로운 40명은 1.2초인데 빠듯한 36명은 25.7초다(네이티브로는 각각 0.53초/12.8초 —
// Pyodide가 2.0~2.3배 느리다). 게이지 예산을 짧게 두면 금방 92%에 닿은 뒤 한참을
// 기어가서, 사용자는 앱이 멈춘 줄 알고 새로고침한다(그러면 처음부터 다시다).
// 엔진의 안전판이 30초이고 시도 1회가 그보다 길어질 수 있으니 그보다 넉넉히 잡는다.
const GEN_TIME_BUDGET_TIGHT_SEC = 45;
// 진행 바 아래 보조문구의 기본값. index.html에 적힌 것과 같은 문장을 여기에도 두는
// 이유는 markGenOverlaySlow가 이 자리를 갈아끼우기 때문이다 — 되돌릴 원본이 필요하다.
//
// 예전 문구는 "인원이 많은 병동은 더 걸릴 수 있어요"였는데 원인을 거꾸로 말하고 있었다.
// 브라우저 실측으로 여유로운 40명이 1.2초, 빠듯한 36명이 25.7초다 — 느리게 만드는 건
// 인원이 많아서가 아니라 모자라서다(경우의 수를 다 뒤져도 최소인력이 안 채워져 수리
// 로직이 계속 돈다). 틀린 원인을 알려주면 파트장이 엉뚱한 조치를 한다.
const GEN_SUB_DEFAULT = "보통 몇 초면 끝납니다. 창을 닫지 말고 잠시만 기다려주세요.";
const GEN_SUB_TIGHT = "인원이 빠듯한 달은 맞는 배치를 찾기 어려워 오래 걸립니다" +
  "(1분이 넘기도 하고, 꼼꼼히 만들기는 몇 분까지). 새로고침하면 처음부터 다시 하니 그대로 기다려주세요.";
let genProgressTimer = null;
let genProgressT0 = 0;
let genProgressBudget = GEN_TIME_BUDGET_SEC;

// ---------------------------------------------------------------- 꼼꼼히 만들기 (시도 9회)
// 같은 규칙으로 3회 대신 9회 만들어 점수표로 고른다. 기준선 201개 달 실측(docs/report_v0.86/bench/
// baseline_seeds12_261030.json): 12회 중 최선이 3회 중 최선보다 154개 달에서 좋았고, 그 개선의 대부분이
// 6~9회째에서 나와 9로 정했다(12회는 83→82로 거의 평평한데 시간은 1/3 더). 처음엔 기본이 꺼짐이었다(시간이 3배라
// 폰에서 몇 분이 걸린다). 2026-11-22부터 기본이 켜짐이다(사용자 결정 — 더 좋은 표가 먼저다). 급하면 끄면 3회만 돈다.
// 체크 상태는 저장하지 않는다(새로 열면 켜짐).
// 시도 수는 platform.js가 body의 attempts로 읽어 시드 큐로 돌리고, 시도 하나가 끝날 때마다 onProgress로
// 알려 준다. 재생성·편집 적용도 같은 옵션을 쓴다 — 켜 둔 사람은 그 표를 다시 짤 때도 꼼꼼히를 원한다.
const THOROUGH_ATTEMPTS = 9;
// 점수표의 시드 옆 전략 글자 설명 — 정의는 엔진(generator.py _STRATEGY_MIX)에 있고 여기는 사람 말로만.
const STRATEGY_HELP = {
  W: "주말 몫 우선 — 주말·공휴일 칸을 채울 때 주말 근무가 적은 사람을 블록 이어가기보다 먼저",
  S: "고연차 먼저 — 주간 칸을 채울 때 그 조에 숙련도 4 이상이 없으면 고연차를 숙련도·주말·형평성보다 먼저",
  SW: "고연차 먼저 + 주말 몫 우선",
  SB: "고연차 먼저 + 블록 이어가기 먼저(1~2일째 주간 블록을 모든 날에서 먼저 이어 짧은 블록을 줄임)",
  BW: "블록 이어가기 먼저 + 주말 몫 우선",
  B: "블록 이어가기 먼저 — 1~2일째 주간 블록을 모든 날에서 먼저 이어 짧은 블록을 줄임",
};
const GEN_SUB_THOROUGH = `평소에는 근무표 3개를 만들어 고르는데, 지금은 ${THOROUGH_ATTEMPTS}개를 만들어 고릅니다. ` +
  "일반 생성보다 오래 걸리고, 인원이 빠듯한 달은 1~2분이 걸릴 수 있습니다. 창을 닫지 말고 기다려주세요.";
let genDriven = null;   // 꼼꼼히 만들기 진척 {done,total,at,avg} — 게이지를 시간 추정 대신 시도 수로 그린다
let genThorough = false;
function thoroughOn() { const c = $("#thoroughChk"); return !!(c && c.checked); }
// 원티드 우선 체크는 근무정보 묶음(.info-section) 밖이라 그 묶음의 저장 이벤트가 안 닿는다 — 따로 저장한다. 값은 '근무표 생성' 때
// 설정과 함께 엔진에 간다.
// 만든 표가 있으면 엔진의 설정에도 같은 값을 넣는다(setWantedFirst) — 결과 화면의 체크와 한 값이다. 예전 안내는 "'근무표 생성'을
// 다시 누르면 반영됩니다"였는데, 이제는 재생성·나머지 자동 생성에도 반영된다.
document.getElementById("wantedFirstChk")?.addEventListener("change", (e) => {
  setWantedFirst(!!e.target.checked, "input");
});
function genOpts() {
  if (!thoroughOn()) return { method: "POST" };
  const body = { attempts: THOROUGH_ATTEMPTS };
  return { method: "POST", body: JSON.stringify(body), onProgress: onGenProgress };
}
// attempt_key와 같은 순서(그 밖의 필수 → 0명인 근무 → 절반 미만 → 모자란 사람 + 숙련도 → 형평성 점수 → 전체 → 앞 시드, 2026-12-18).
// 화면 표시(지금까지 최선·점수표 접기)에만 쓴다 — 최종 선택은 엔진(choose_attempt) 한 벌이다. 깊이 필드가 없는 옛 기록
// (받은 문의의 점수표)은 예전 순서(운영 필수 → 숙련도 → 점수)가 된다 — 엔진의 attempt_key와 같은 대체값이다.
function attemptBetter(a, b) {
  const key = x => [x.other ?? x.blocking, x.dz || 0, x.dh || 0, Math.round(((x.dshort || 0) + (x.h15 || 0)) * 10),
    -Math.round((x.one_raw ?? x.one ?? 0) * 10), x.hard, x.seed];   // 5번째 = 형평성 점수(높을수록 좋다)
  const ka = key(a), kb = key(b);
  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] < kb[i];
  return false;
}
function fmtSec(s) {
  s = Math.max(1, Math.round(s));
  return s < 60 ? `${s}초` : `${Math.floor(s / 60)}분 ${s % 60}초`;
}
function onGenProgress(p) {
  const step = $("#genOverlayStep");
  if (!step) return;
  genDriven = { done: p.done, total: p.total, at: Date.now(), avg: p.done ? p.elapsed / p.done : null };
  const best = p.stats.length ? p.stats.reduce((a, b) => (attemptBetter(b, a) ? b : a)) : null;
  let txt = `근무표 ${p.done}/${p.total}개`;
  if (p.workers > 1) txt += ` (${p.workers}개 동시)`;
  if (!p.done) txt += " — 첫 근무표 만드는 중…";
  if (best) txt += ` · 지금까지 최선: 필수 위반 ${best.blocking} · 숙련도 구멍 ${best.h15} · 추가 검토 포함 ${best.hard}`;
  if (p.stopping) txt += " · 돌고 있는 시도가 끝나면 멈춥니다";
  else if (p.done && p.done < p.total) txt += ` · 약 ${fmtSec((p.total - p.done) * (p.elapsed / p.done))} 남음`;
  step.textContent = txt;
}
$("#genStopBtn").onclick = () => {
  const btn = $("#genStopBtn");
  if (requestGenStop()) { btn.disabled = true; btn.textContent = "돌고 있는 시도가 끝나면 멈춥니다…"; }
};

// ---------------------------------------------------------------- 생성 중 시각화 (오버레이 애니메이션)
// 생성할 때마다 열두 가지(비·여정·파문·나선·야경·만다라·다공성 질서·성장하는 근무표·병동의 악보·한 달의 궤도·
// 교환의 성좌·차원의 접힘) 중 하나를 직전 것만 빼고 무작위로 골라 #genRain 캔버스에 그린다. 그리는 코드는
// genviz.js(GenViz)에 있고, 여기서는 진행 비율만 넘긴다 — 게이지는 끝나기 전 98%에서 멈추므로 98%를 다 찬 것으로
// 본다. 칸은 genviz.js에 실린 실제 생성 기록(앱 샘플 명단·2026년 10월)의 순서로 놓인다(Worker가 도는 동안은 이번
// 생성의 순서를 알 수 없다). 사람 수·날짜도 그 기록 기준이다. 점검용 고정: window.__genVizForce = '야경'.
// 캔버스 아래 #genVizDesc에 그 연출이 무엇을 보여 주는지 한두 문장을 적는다(GenViz.currentDesc).
function startGenViz() {
  const cv = $("#genRain"), desc = $("#genVizDesc");
  if (!cv || !window.GenViz) return;
  window.GenViz.start(cv, {
    progress: () => (parseFloat(($("#genProgressFill") || {}).style?.width || "0") || 0) / 98,
  });
  if (desc) {
    const t = window.GenViz.currentDesc ? window.GenViz.currentDesc() : null;
    desc.textContent = t || "";
    desc.style.display = t ? "" : "none";
  }
}
function stopGenViz() {
  if (window.GenViz) window.GenViz.stop();
  const desc = $("#genVizDesc");
  if (desc) desc.style.display = "none";
}

// thorough: 생성·재생성·편집 적용에서 꼼꼼히 만들기가 켜져 있을 때 — 진척 줄과 멈추기 단추를 보인다.
// 다른 오버레이(시드 바꾸기·보고서)는 넘기지 않으므로 숨긴다.
function showGenOverlay(msg, thorough, rain) {
  $("#genOverlayMsg").textContent = msg;
  const rc = $("#genRain");
  if (rc) rc.style.display = rain ? "" : "none";
  if (!rain && $("#genVizDesc")) $("#genVizDesc").style.display = "none";   // 연출 없는 오버레이에 지난 설명이 남지 않게
  const sub = $("#genOverlaySub");
  if (sub) sub.textContent = thorough ? GEN_SUB_THOROUGH : GEN_SUB_DEFAULT;   // 지난번 '느림' 문구가 남아있지 않게
  genThorough = !!thorough;
  genDriven = null;
  const step = $("#genOverlayStep"), stopBtn = $("#genStopBtn");
  if (step) { step.style.display = thorough ? "" : "none"; step.textContent = thorough ? `근무표 0/${THOROUGH_ATTEMPTS}개 — 준비 중…` : ""; }
  clearGenStop();   // 지난 생성에서 미리 눌러 둔 멈추기가 이번 생성에 남지 않게
  if (stopBtn) { stopBtn.style.display = thorough ? "" : "none"; stopBtn.disabled = false; stopBtn.textContent = "여기까지 결과로 멈추기"; }
  $("#genOverlay").style.display = "";
  const fill = $("#genProgressFill");
  fill.style.width = "0%";
  if (rain) startGenViz();
  genProgressT0 = Date.now();
  genProgressBudget = GEN_TIME_BUDGET_SEC;
  clearInterval(genProgressTimer);
  genProgressTimer = setInterval(() => {
    const elapsed = (Date.now() - genProgressT0) / 1000;
    const budget = genProgressBudget;
    let pct;
    if (genDriven && genDriven.total) {
      // 시도 수로 그린다. 끝난 시도 사이는 지난 시도의 평균 시간만큼 천천히 채운다(멈춘 게 아니라는 표시).
      const since = (Date.now() - genDriven.at) / 1000;
      const partial = genDriven.done < genDriven.total ? Math.min(0.9, since / (genDriven.avg || budget)) : 0;
      pct = Math.min(98, ((genDriven.done + partial) / genDriven.total) * 98);
    } else {
      pct = elapsed <= budget
        ? (elapsed / budget) * 92
        : 92 + Math.min(6, (elapsed - budget) * 0.5);
    }
    fill.style.width = pct.toFixed(1) + "%";
  }, 200);
}
// 생성이 이미 시작된 뒤(set_config 응답을 받은 뒤)에야 인력난인지 알 수 있으므로,
// 그때 문구와 게이지 예산을 갈아끼운다. 경과시간(genProgressT0)은 일부러 건드리지
// 않는다 — 다시 0부터 채우면 앞서 지난 시간이 없던 일이 돼 더 느려 보인다.
function markGenOverlaySlow(msg) {
  const el = $("#genOverlayMsg");
  if (el) el.textContent = msg;
  const sub = $("#genOverlaySub");
  if (sub) sub.textContent = genThorough ? GEN_SUB_THOROUGH + " 인원이 빠듯해 더 오래 걸립니다." : GEN_SUB_TIGHT;
  genProgressBudget = GEN_TIME_BUDGET_TIGHT_SEC;
}
function hideGenOverlay() {
  $("#genOverlay").style.display = "none";
  stopGenViz();
  clearInterval(genProgressTimer);
  genProgressTimer = null;
}

// 입력①② 중 하나라도 업로드가 반려된 채(빨간 오류 문구가 아직 안 지워진 채)
// 남아있으면, 그 파일은 반영되지 않았다는 뜻이다 — 이 상태에서 그냥 생성하면
// 사용자가 방금 올린 값이 반영됐다고 착각한 채 옛 값으로 근무표가 만들어질 수
// 있으므로, 생성 자체를 막고 어느 입력에 문제가 남아있는지 알려준다.
function unresolvedUploadErrors() {
  return [["#wantedStatus", "입력①"], ["#staffTableStatus", "입력②"]]
    .filter(([sel]) => $(sel)?.classList.contains("upload-error"))
    .map(([, label]) => label);
}

// ✕ 오류(빨강) — 생성이 반려된 이유. 예전엔 토스트로만 띄웠는데 몇 초 뒤 사라져서,
// 그 순간 화면을 안 보고 있으면 "눌렀는데 아무 일도 안 일어났다"로 보였다. 무엇을
// 고쳐야 하는지가 적힌 줄이라 남아 있어야 한다(업로드의 초록·노랑과 같은 취급).
function clearGenError(statusEl) {
  if (!statusEl || !statusEl.parentElement) return;
  statusEl.parentElement.querySelectorAll(".gen-error").forEach(n => n.remove());
}
function showGenError(statusEl, text) {
  if (!statusEl || !statusEl.parentElement || !text) return;
  clearGenError(statusEl);
  const p = document.createElement("p");
  p.className = "hint gen-error";
  p.textContent = "\u2716 " + text;
  statusEl.insertAdjacentElement("afterend", p);
}

let genWaitingUploads = false;
async function runGenerate(btn, statusEl) {
  // 파일을 읽는 중이면 다 읽은 뒤에 이어서 만든다 — 올리고 곧바로 누르는 것이 가장 흔한 순서다(위 inflightUploads).
  // 기다리는 동안 또 누른 것은 흘려보낸다(둘이 같이 깨어나면 생성이 두 번 겹쳐 돈다).
  if (genWaitingUploads) return;
  if (inflightUploads.size) {
    genWaitingUploads = true;
    clearGenError(statusEl);
    if (statusEl) statusEl.textContent = "올린 파일을 읽는 중입니다 — 끝나면 이어서 만듭니다…";
    try { await Promise.allSettled([...inflightUploads]); }
    finally { genWaitingUploads = false; if (statusEl) statusEl.textContent = ""; }
  }
  clearGenError(statusEl);
  const unresolved = unresolvedUploadErrors();
  if (unresolved.length) {
    const msg = `${unresolved.join(", ")}에 아직 해결되지 않은 업로드 오류가 있습니다 — "오류 지우기"로 ` +
      `오류 문구를 지우거나(이전 파일이 있으면 그 파일로, 없으면 예제 값으로 만들어집니다) 파일을 고쳐 다시 올린 뒤 생성하세요`;
    showGenError(statusEl, msg);
    if (!isInViewport(statusEl.parentElement.querySelector(".gen-error"))) showToast(msg, true);
    return;
  }
  // 명단이 없으면 만들지 않는다. 올린 파일이 하나도 없으면 예제 값으로 만들어지므로(2026-11-25) 여기 오는 것은 ① 입력②만 올렸는데
  // 그 파일로는 명단을 정할 수 없을 때 ② 명단 없는 입력①만 올렸을 때 ③ 예제 값을 받지 못했을 때다. 단추를 잠가 두지 않고 누르면
  // 이유를 말한다 — 잠긴 단추는 왜 안 눌리는지 말이 없다.
  if (!formStaff.length) {
    const msg = wantedSource === "file"
      ? "올린 입력①에 명단이 없습니다 — 이름 옆 직급·숙련도·가능근무를 채운 원티드표를 올린 뒤 생성하세요('양식(다운로드)'에 그 칸이 있습니다)."
      : prevRosterNames.length
      ? "입력① 원티드표가 없습니다 — 올린 입력②로는 명단을 정할 수 없습니다. 입력①을 올린 뒤 생성하세요."
      : "입력 파일이 없습니다 — 입력① 원티드표를 올린 뒤 생성하세요. '양식(다운로드)'으로 받은 파일에 명단과 신청을 적어 올리면 됩니다.";
    showGenError(statusEl, msg);
    // 파일을 올리면 이 안내는 스스로 사라진다(recomputeStaff) — 올렸는데도 "파일이 없습니다"가 남아 있으면 안 올라간 줄 안다.
    const shown = statusEl.parentElement.querySelector(".gen-error");
    if (shown) shown.dataset.kind = "nofile";
    const up = $("#wantedInput") && $("#wantedInput").closest(".upload-item");
    if (up && !isInViewport(up)) up.scrollIntoView({ block: "center", behavior: "smooth" });
    if (!isInViewport(statusEl.parentElement.querySelector(".gen-error"))) showToast(msg, true);
    return;
  }
  // 최소인력 칸을 먼저 읽어본다 — 못 읽는 칸이 있으면 생성하지 않는다. 대충 0으로 채워
  // 만들면 "그 근무가 아무도 없어도 되는 달"이 조용히 만들어진다.
  const preCfg = buildCfgFromForm();
  if (minStaffErrors.length) {
    // 빈 칸은 "근무인력 표 15칸·근무정보 4칸이 비어 있습니다" 한 줄로 묶고(19개를 슬래시로
    // 이어 붙인 한 문단은 아무도 안 읽는다, 2026-10-31 검토 A-14), 값이 잘못된 칸은 이유를
    // 그대로 적는다. 첫 빈 칸으로 포커스를 보내 어디부터 채울지 보여준다.
    const empties = minStaffEmptyFields;
    const emptySet = new Set(empties.map(e => `${e.label} 칸이 비어 있습니다`));
    const others = minStaffErrors.filter(m => !emptySet.has(m));
    const nMs = empties.filter(e => e.id.startsWith("ms_")).length;
    const nInfo = empties.length - nMs;
    const parts = [];
    if (empties.length) {
      parts.push([nMs ? `근무인력 표 ${nMs}칸` : "", nInfo ? `근무정보 ${nInfo}칸` : ""].filter(Boolean).join("·") +
        `이 비어 있습니다 (첫 빈 칸: ${empties[0].label})`);
    }
    parts.push(...others);
    const msg = `근무인력·설정 칸을 확인해주세요 — ${parts.join(" / ")}`;
    showGenError(statusEl, msg);
    // 접혀 있던 칸이면 편다 — 고칠 칸이 안 보이는 채로 "확인해주세요"만 뜨면 안 된다.
    for (const id of ["infoSec", "msSec"]) { const d = document.getElementById(id); if (d) d.open = true; }
    const first = empties.length ? document.getElementById(empties[0].id) : null;
    if (first) {
      const sec = first.closest("details");
      if (sec && !sec.open) sec.open = true;
      first.scrollIntoView({ block: "center", behavior: "smooth" });
      try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); }
    }
    // 안내문이 화면에 보이면 토스트로 같은 말을 또 하지 않는다 — 폰에서 토스트가 그 안내를 가렸다.
    if (!isInViewport(statusEl.parentElement.querySelector(".gen-error"))) showToast(msg, true);
    return;
  }
  const usedSample = sampleOn();     // 지금 화면의 값이 예제 값인가 — 표가 나온 뒤 그렇다고 적어 둔다
  const btns = [$("#generateBtn"), $("#generateBtnMid")].filter(Boolean);
  btns.forEach(b => b.disabled = true);
  if (statusEl) statusEl.textContent = "생성 중...";
  showGenOverlay("근무표를 생성하는 중입니다…", thoroughOn(), true);
  try {
    const cfg = preCfg;
    const cfgResult = await api("/api/set_config", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cfg),
    });
    lastConfigWarning = cfgResult.warning || null;
    lastStaffing = cfgResult.staffing || null;
    if (lastStaffing && lastStaffing.level && lastStaffing.level !== "ok") {
      markGenOverlaySlow("인원이 빠듯해 평소보다 오래 걸립니다 — 계산 중입니다…");
    }
    if (lastStaffing && lastStaffing.designated && lastStaffing.designated.message) {
      showToast(lastStaffing.designated.message, true);
    }
    ST = await api("/api/generate", genOpts());
    tableFromSample = usedSample;
    // '야간 먼저'는 여기서 고르지 않는다 — 결과 화면의 '🌙 야간만 보고 근무 만들기'로 들어간다(enterNightStage). 예전엔 생성 버튼 아래
    // '만드는 방법'에서 골랐는데, 어차피 전체를 만든 뒤 야간만 드러내는 것이라 만들기 전에 정하게 할 이유가 없었다(사용자 2026-11-20).
    SWAP = null;
    render();
    showToast(lastConfigWarning || (usedSample
      ? "예제 값으로 만든 근무표입니다 — 본인 병동 근무표는 본인 파일(입력①)을 넣어야 만들어집니다"
      : "근무표 생성 완료 — 파일은 표 위에서 받고, 확인할 문제는 오른쪽(폰은 아래)에 있습니다"),
      !!lastConfigWarning);
    refreshFragile();
    noteFirstUse("gen");
  } catch (e) {
    if (statusEl) statusEl.textContent = "";
    showGenError(statusEl, (e && e.message) ? e.message : String(e));
  } finally {
    btns.forEach(b => b.disabled = false);
    // "생성 중..."은 진행 표시일 뿐이라 성공/실패와 무관하게 항상 지운다.
    // (예전엔 성공 시 남겨뒀는데, 결과 화면에서 "입력으로 돌아가기"를 누르면
    //  그 문구가 그대로 남아 있어 다시 생성 중인 것처럼 보였다.)
    if (statusEl) statusEl.textContent = "";
    hideGenOverlay();
  }
}
$("#generateBtn").onclick = () => runGenerate($("#generateBtn"), $("#genStatus"));
const generateBtnMid = $("#generateBtnMid");
if (generateBtnMid) {
  generateBtnMid.onclick = () => runGenerate(generateBtnMid, $("#genStatusMid"));
}

// 페이지 로드 시: 판별 준비(브라우저판은 Pyodide 부팅) → 근무정보·근무인력을 샘플 값(또는 저장해 둔 값)으로 채움.
// 명단·신청은 예제 값(샘플 병동 명단 · 예제 신청)으로 시작한다 — 파일을 올리면 그 파일의 것으로 바뀐다(sampleOn).
(async function boot() {
  if (!(await bootPlatform())) return;   // 실패 사유는 platform.js가 화면에 띄운다
  let useSaved = false;
  try {
    const cfg = await api("/api/sample");
    // 샘플 기본값 위에 이 브라우저에 저장해둔 설정을 덮어쓴다 — 병동인력표 파일(옛 입력①)이 없어진
    // 뒤로는 이게 "지난번에 맞춰둔 값"을 되찾는 유일한 길이다.
    // 저장을 꺼둔 상태면 남아 있는 값이 있어도 쓰지 않는다(끈 사람에게 옛 값이
    // 되살아나면 안 된다).
    useSaved = !!loadSettings();
    fillForm(useSaved ? withSavedSettings(cfg) : cfg);
    settingsSource = useSaved ? "saved" : "sample";
    await loadSampleRequests();
  } catch (e) {
    showToast("샘플 로드 실패 — 직접 입력해주세요", true);
  }
  settingsReady = true;
  renderSourceBadges();
  // 근무정보·근무인력은 늘 펴 둔다(사용자 2026-11-13: "입력 화면 쪽 접어 두지 마"). 저장된 값으로 열릴 때 접어 두던 것을
  // 한나절 만에 뺐다 — 접혀 있으면 지금 무슨 값으로 만드는지가 한 번 더 눌러야 보인다. 손으로 접을 수는 있다.
  refreshStaffTableStatus();
  // 처음 연 기기(저장된 설정 없음)에는 세 단계 체크리스트를 띄운다 — 배포톡의 "① 그대로 생성 ②
  // 양식 받아 명단 ③ 우리 값"을 화면 안으로 옮긴 것. 저장된 설정이 있으면 이미 쓰는 사람이다.
  initFirstUseCard(!useSaved);
})();


// ================================================================ 설정 브라우저 저장
// 병동인력표 엑셀(옛 입력①)을 없애면서, 설정·근무인력을 매달 손으로 다시 채우는 일이
// 없도록 이 브라우저에 저장한다. 저장하는 것은 '달이 바뀌어도 그대로인 것'뿐이다 —
// 병동명·연월·상한값·근무인력 표. 사람 명단·원티드 신청·전입 같은 '그 달의 내용'은
// 절대 저장하지 않는다. 지난달 것이 남아 있으면 오류 하나 없이 틀린 근무표가 나온다.
// 저장은 늘 켜져 있다. 예전엔 '마지막 설정값 저장' 단추로 끌 수 있었는데, 당연한 동작에 단추가 있으니
// 오히려 "이게 뭐지"가 됐다(사용자 요청 2026-10-31). 지우는 단추('저장한 설정 지우기')도 2026-11-24에 뺐다.
// 숨긴 단추의 코드는 남기지 않고 걷어냈다(이 저장소 규칙: 숨길 거면 코드도 같이). 옛 끔 상태 키
// (ns_settings_on)는 더 읽지 않는다 — 꺼 뒀던 기기도 이제 저장한다.
const SETTINGS_KEY = "ns_settings_v1";

// 브라우저 저장소는 사내 정책·시크릿 모드에서 아예 막힐 수 있다(SecurityError). 저장이
// 안 되는 것보다 나쁜 건 "왜 안 되는지 모르는 것"이라, 실패해도 앱은 계속 돌리되 한
// 번은 알려준다. (예전엔 여기서 pyodide 판에만 있는 함수를 불러서, 저장소가 막힌 바로
// 그 순간에 옛 Flask 판이 ReferenceError로 넘어졌다 — 하필 알려야 할 때 말이 없었다.)
let settingsStorageWarned = false;
function settingsStorageFailed(e, what) {
  console.warn("localStorage", what, e);
  if (settingsStorageWarned) return;
  settingsStorageWarned = true;
  showToast("이 브라우저에서는 저장소를 쓸 수 없어 설정이 저장되지 않습니다"
    + "(사내 정책·시크릿 모드 등) — 근무표 생성·다운로드는 그대로 됩니다.", true);
}

function saveSettings() {
  if (!settingsReady) return;   // 화면을 채우는 중에 반쪽짜리 값이 저장되는 것을 막는다
  if (VOC_VIEW) return;         // 관리자 모드의 입력 화면은 남의 병동 값이다 — 내 브라우저에 저장하면 다음 생성이 그 값으로 나간다
  try {
    const cfg = buildCfgFromForm();
    // 못 읽는 칸이 있는 상태를 저장하면, 다음에 앱을 열었을 때 그 잘못된 값이 되살아난다.
    if (minStaffErrors.length) return;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({
      ward_id: cfg.ward_id, year: cfg.year, month: cfg.month,
      params: {
        min_staff: cfg.params.min_staff,
        off_max_per_month: cfg.params.off_max_per_month,
        max_consecutive_work: cfg.params.max_consecutive_work,
        night_quota_low: cfg.params.night_quota_low,
        night_quota_high: cfg.params.night_quota_high,
        prn_mix: cfg.params.prn_mix,
        wanted_first: cfg.params.wanted_first,
      },
    }));
  } catch (e) { settingsStorageFailed(e, "write"); }
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { settingsStorageFailed(e, "read"); return null; }
}

// 저장된 설정을 샘플 cfg 위에 덮어쓴다 — 저장된 적 없는 항목(인원 명단 등)은 샘플
// 값이 그대로 남는다. 저장본이 깨졌거나 없으면 샘플만 쓰고 조용히 넘어간다.
function withSavedSettings(cfg) {
  const saved = loadSettings();
  if (!saved) return cfg;
  const out = { ...cfg, params: { ...(cfg.params || {}) } };
  if (saved.ward_id !== undefined) out.ward_id = saved.ward_id;
  // 연월은 일부러 되살리지 않는다 — 아래 nextMonth()가 항상 다음 달로 잡는다.
  // 만드는 것은 늘 다음 달 근무표인데 지난달 값이 되살아나면, 화면 연월을 안 보고
  // 그대로 만들었다가 한 달 어긋난 근무표가 나온다.
  for (const k of ["min_staff", "off_max_per_month", "max_consecutive_work",
                   "night_quota_low", "night_quota_high", "prn_mix", "wanted_first"]) {
    if (saved.params && saved.params[k] !== undefined) out.params[k] = saved.params[k];
  }
  return out;
}

let settingsReady = false;
// 설정·근무인력 칸은 개수가 많고 표는 다시 그려지기까지 한다 — 칸마다 핸들러를 다는
// 대신 감싸는 영역 하나에서 이벤트를 받는다(표를 다시 그려도 계속 동작).
document.querySelector(".info-section")?.addEventListener("input", saveSettings);
document.querySelector(".info-section")?.addEventListener("change", saveSettings);

// 근무정보·근무인력의 숫자 칸은 누르면 값이 통째로 선택된다 — 지우고 다시 적지 않아도 새 숫자를 바로 치면
// 된다. 근무인력 표는 값이 미리 들어 있어 "0을 지우고 7을 쳐야" 했고(빈 칸은 자리표시자라 바로 쳐졌다),
// 그 차이가 입력을 불편하게 했다(사용자 요청 10/31). 마우스는 누른 뒤 놓을 때 선택이 풀리므로 그 한 번만 막는다.
(() => {
  const sec = document.querySelector(".info-section");
  if (!sec) return;
  let justFocused = null;
  const isNum = el => el instanceof HTMLInputElement && el.type === "number";
  sec.addEventListener("focusin", (e) => {
    if (!isNum(e.target)) return;
    justFocused = e.target;
    try { e.target.select(); } catch (_) { /* 일부 브라우저는 number에 select가 없다 */ }
  });
  sec.addEventListener("mouseup", (e) => {
    if (justFocused && e.target === justFocused) { e.preventDefault(); justFocused = null; }
  });
  sec.addEventListener("focusout", () => { justFocused = null; });
})();


// '저장한 설정 지우기'·'샘플 값으로 되돌리기' 단추는 뺐다(사용자 2026-11-24) — 단추·처리 코드·점검을 같이 걷어냈다. 저장한 값을 지우려면
// 브라우저의 사이트 데이터를 지운다(저장되는 것은 병동명·연월·상한값·근무인력 표뿐이다).

// ================================================================ 직전 결과 보존 (세션 범위)
// 새로고침·뒤로가기 한 번에 10초 걸린 표와 올린 입력①②가 통째로 사라졌다(2026-10-31 검토 P13·§3).
// 마지막 결과의 요점(연월·표·고정 칸·수정 대기)과 올린 입력 파일의 바이트를 **sessionStorage**에 둔다 —
// 탭을 닫으면 소멸한다. localStorage는 쓰지 않는다: 사용자 매뉴얼(manual.html)의 '보안 · 개인정보' 절이 "기기에 계속 남는 것은
// 설정뿐, 근무표·입력은 그 탭 안에만"이라 약속하고, 명단·신청이 기기에 남으면 다음 사람이 그대로 연다. 용량을 넘기면 조용히 생략한다.
//
// 복원은 '표를 다시 그리기'가 아니라 **입력을 다시 올려 다시 만들기**다. Worker(Python) 상태는 새로고침에
// 날아가므로 표만 그려 두면 다운로드·편집이 전부 "생성된 근무표가 없다"로 막힌다 — 그게 더 나쁘다. 같은
// 입력·같은 시드면 같은 표가 나오고(엔진이 결정적), 고정 칸은 편집으로 다시 올려 적용한다. 그래도 다르면
// 몇 칸이 다른지 그대로 말한다.

// '변경 안내 초안'은 뺐다(사용자 결정 2026-11-26: "빼"). 공지한 판을 '기준본'으로 정해 두고 그 뒤 바뀐 칸을 사람별 안내 문구로
// 만들어 복사하던 칸이다(결과 화면 › 상세 자료 맨 아래). 11-09에 "숨겨 두고"라 해 접어 두었는데, 11-16에 그 접힘이 없어지면서
// 상세 자료 탭에 도로 나와 있었다 — 쓰지 않는 것이 화면에 있으면 "이게 왜 있냐"가 된다. 숨기지 않고 걷어냈다: 칸·기준본 올리기
// (/api/baseline_month)·이 탭에 보관하던 기준본·모양·점검. 되살리지 말 것 — 필요하면 이 커밋 직전을 본다.
// 열려 있던 탭에는 옛 판이 적어 둔 기준본(명단·근무표)이 세션에 남아 있을 수 있어 아래에서 한 번 지운다.
function sessionDel(key) { try { sessionStorage.removeItem(key); } catch (e) { /* 없는 것과 같다 */ } }

// '직전 근무표가 있습니다' 카드(새로고침 뒤 입력 화면 맨 위에 뜨던 복원 안내)는 뺐다(사용자 결정 2026-11-13).
// 카드가 그 기능의 유일한 입구였으므로 카드만 숨기지 않고 복원 길 전체 — 표와 올린 입력①②를 탭 세션에 적어 두기,
// 다시 올려 다시 만들기 — 를 같이 걷어냈다(숨긴 코드는 테스트가 초록이어도 아무도 못 쓴다). 복원은 '같은 입력으로 다시
// 만들기'라 야간 확정을 거친 표처럼 그대로 돌아오지 않는 경우도 있었다. 이제 새로고침하면 표는 사라진다 — 떠나기 전에
// 브라우저가 한 번 묻는 것(platform.js beforeunload)과 출력①②가 보관 수단이다.
// 이미 열려 있던 탭에는 옛 판이 적어 둔 명단·근무표가 세션에 남아 있을 수 있어 한 번 지운다.
sessionDel("ns_session_result_v1"); sessionDel("ns_session_files_v1"); sessionDel("ns_session_notice_v1");

// 새로고침·뒤로가기·탭 닫기 전에 한 번 묻는다 — 표가 있거나, 손으로 고친 칸이 있거나, 입력①②를 올린
// 상태면. 폰에서 뒤로가기를 습관적으로 누르는 사람이 10초 걸린 표를 통째로 잃었다(2026-10-31 검토 P13).
// 부팅 실패 화면의 '다시 시도'·관리자 모드 '끝내기'처럼 우리가 시키는 이동은 묻지 않는다(window.__allowUnload).
function unloadGuardNeeded() {
  if (window.__allowUnload) return false;
  return !!ST || wantedActive() || staffTableLoaded;
}
window.addEventListener("beforeunload", (e) => {
  if (!unloadGuardNeeded()) return;
  e.preventDefault();
  e.returnValue = "";   // 크롬·사파리는 이 값이 있어야 묻는다(문구는 브라우저 것)
});

// ================================================================ 첫 사용 체크리스트
// 처음 연 기기(저장된 설정 없음)에서 생성 버튼 위에 뜨는 세 단계 카드. 각 단계는 실제로 그 일을
// 하면 자동으로 체크된다(생성했음 / 입력① 올렸음 / 설정 바꿨음). 닫으면 다시 안 뜬다(localStorage).
// 세 단계가 다 끝나도 다시 안 뜬다 — 그때는 이미 쓰는 사람이다.
const FIRST_USE_KEY = "ns_firstuse_v1";
let firstUse = null;   // {show, gen, wanted, settings, closed}
function loadFirstUse() {
  try { return JSON.parse(localStorage.getItem(FIRST_USE_KEY) || "null") || {}; } catch (e) { return {}; }
}
function saveFirstUse() {
  try { localStorage.setItem(FIRST_USE_KEY, JSON.stringify(firstUse)); } catch (e) { /* 안 저장돼도 이번 세션엔 뜬다 */ }
}
function initFirstUseCard(fresh) {
  const saved = loadFirstUse();
  // 저장된 설정이 없는 기기(fresh)이거나, 전에 카드를 보기 시작했는데 아직 끝내지 않은 기기면 보인다.
  const started = saved.started || fresh;
  // 세 단계를 다 끝낸 것을 한 번 보여줬으면(doneShown) 다음에 열 때는 닫힌 것으로 본다.
  firstUse = { started, gen: !!saved.gen, wanted: !!saved.wanted, settings: !!saved.settings,
               closed: !!saved.closed || !!saved.doneShown, doneShown: !!saved.doneShown };
  if (started && !saved.started) saveFirstUse();
  renderFirstUseCard();
}
function noteFirstUse(step) {
  if (!firstUse || !firstUse.started || firstUse[step]) return;
  firstUse[step] = true;
  saveFirstUse();
  renderFirstUseCard();
}
function renderFirstUseCard() {
  const box = $("#firstUseCard");
  if (!box || !firstUse) return;
  const done = firstUse.gen && firstUse.wanted && firstUse.settings;
  if (!firstUse.started || firstUse.closed) { box.style.display = "none"; box.innerHTML = ""; return; }
  const step = (ok, text) => `<li class="${ok ? "done" : ""}"><span class="chk" aria-hidden="true">${ok ? "✓" : "○"}</span><span class="txt">${text}</span></li>`;
  box.style.display = "";
  box.innerHTML =
    `<div class="first-use-head"><b>처음이면 이 순서로</b> <button type="button" class="linklike" id="firstUseClose">닫기</button></div>` +
    `<ol class="first-use-steps">` +
    step(firstUse.gen, "① 그대로 <b>[근무표 생성]</b>을 눌러 결과 화면을 한 번 보기 — 예제 병동(40명) 값으로 만들어집니다") +
    step(firstUse.wanted, "② 입력①의 <b>양식(다운로드)</b>을 받아 우리 명단·신청을 넣고 <b>업로드</b> — 본인 파일을 넣어야 본인 병동 근무표가 됩니다") +
    step(firstUse.settings, "③ <b>근무정보·근무인력</b>을 우리 병동 값으로 고치기 — 한 번 고치면 이 브라우저에 저장됩니다") +
    `</ol>` +
    `<p class="hint">막히면 <a href="manual.html#in" target="_blank" rel="noopener">📘 사용자 매뉴얼의 입력 화면 따라하기</a>를 옆에 띄워 두고 그대로 누르세요 — 실제 화면에 누를 자리가 표시됩니다.</p>` +
    (done ? `<p class="hint first-use-done">✓ 세 단계를 모두 마쳤습니다 — 다음 달부터는 입력①·②만 올리고 생성하면 됩니다.</p>` : "");
  $("#firstUseClose").onclick = () => { firstUse.closed = true; saveFirstUse(); renderFirstUseCard(); };
  if (done && !firstUse.doneShown) { firstUse.doneShown = true; saveFirstUse(); }   // 이번엔 보여주고, 다음에 열면 안 뜬다
}
// 설정 칸을 고치면 ③이 체크된다(저장 핸들러와 같은 영역에서 받는다).
document.querySelector(".info-section")?.addEventListener("change", (ev) => {
  if (ev.target instanceof HTMLInputElement) noteFirstUse("settings");
});

// ================================================================ 그리드 렌더 (생성 후)

function shiftClass(v) { return SHIFT_CLASS[v] || ""; }
// OFF는 "·" 대신 원티드오프="X" / 일반오프="/"로 표시(병원 표준 표기) — 셀의 실제 값(v)은
// 편집·순환·드롭다운이 기준으로 쓰는 "OFF" 그대로 유지되고, 화면 표시 글자만 바뀐다.
function shiftText(v, isWanted) {
  if (v === "OFF") return isWanted ? "X" : "/";
  return SHIFT_TEXT[v] !== undefined ? SHIFT_TEXT[v] : v;
}

// 미적용 편집이 없던 마지막 순간의 하단 통계 값 — "이 숫자는 내가 고쳐서 달라진 것"을
// 가려내는 기준. 서버 응답에는 편집이 반영된 값만 오므로 화면이 직접 기억한다.
let BASE_FOOT = null;

// 표를 다시 그리면 .grid-scroll이 통째로 새 요소로 바뀌므로 가로 스크롤이 1일로,
// 페이지 스크롤도 맨 위로 되돌아간다. 생성 직후엔 그게 맞지만(결과를 처음 보는 순간),
// 칸 하나 고쳤을 때는 파트장이 보던 자리를 잃는다 — 모바일은 한 화면에 며칠치만
// 보여서 "20일을 고쳤는데 표가 1일로 튀는" 것으로 보인다. 그래서 편집 경로에서는
// 다시 그리기 전 위치를 재어 두었다가 그대로 돌려놓는다.
function captureScroll() {
  const inner = gridContent.querySelector(".grid-scroll");
  return {
    y: window.scrollY || window.pageYOffset || 0,
    paneTop: gridPane.scrollTop, paneLeft: gridPane.scrollLeft,
    innerTop: inner ? inner.scrollTop : 0, innerLeft: inner ? inner.scrollLeft : 0,
  };
}

function restoreScroll(pos) {
  const inner = gridContent.querySelector(".grid-scroll");
  if (inner) { inner.scrollTop = pos.innerTop; inner.scrollLeft = pos.innerLeft; }
  gridPane.scrollTop = pos.paneTop;
  gridPane.scrollLeft = pos.paneLeft;
  window.scrollTo(0, pos.y);
}

// ---------------------------------------------------------------- 수정 보조 (D-1·D-2)
// 지도는 "채택된 표" 기준이라 미적용 편집이 있는 동안은 그 칸의 표시가 낡을 수 있다 —
// 적용하면 표가 새로 만들어지고 지도도 새로 받는다.
async function refreshFragile() {
  if (!ST) return;
  const round = ST.round;
  // 이 점검은 '이 지도'의 것이다 — 지도가 새로 시작됐거나 비워졌으면(다시 생성 · 문의 파일 열기) 그 자리에서 그만둔다.
  // 회차 번호만 보면 모자라다: 내 표(1회차)를 점검하는 사이 문의 파일(역시 1회차)을 열면 번호가 같아, 내 명단의 사람을 남의 표에
  // 계속 물었다 — 받은 화면에 "존재하지 않는 직원입니다"가 뜨고, 그 오류가 새 지도까지 지워 빗금이 안 나왔다(2026-12-19 문의 재현 점검).
  const mine = { round, loading: true, done: false, total: 0, cells: {}, t0: Date.now() };
  FRAGILE = mine;
  paintFragile();
  // 사람·반달 단위로 나눠 받는다 — 한 번에 받으면 Worker가 수 초 동안 막혀 그 사이 누른
  // 칸 편집이 기다린다. 조각마다 빗금을 바로 얹어 진행이 보이게 한다.
  const half = Math.ceil(ST.num_days / 2);
  try {
    for (const s of ST.staff) {
      for (const [d0, d1] of [[0, half], [half, ST.num_days]]) {
        const part = await api("/api/fragile_map", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ staff_id: s.id, day_from: d0, day_to: d1 }),
        });
        if (!ST || ST.round !== round || FRAGILE !== mine) return;     // 그 사이 다시 생성됐거나 다른 표가 됐으면 버린다
        Object.assign(FRAGILE.cells, part.cells);
        FRAGILE.total = part.total;
        if (part.done) {
          Object.assign(FRAGILE, { done: true, fixed: part.fixed, row_fixed: part.row_fixed, swap_only: part.swap_only });
        }
        paintFragile();
      }
    }
    FRAGILE.loading = false;
  } catch (e) {
    if (FRAGILE !== mine) return;      // 낡은 점검의 오류가 새 지도를 지우지 않게
    FRAGILE = null;
  }
  paintFragile();
}

function fragileTitle(info) {
  if (info.row) return "고정 칸 — 어느 근무로 바꿔도 이 사람 행의 규칙(" + info.rules.join(", ") + ")을 깹니다. 맞교환도 안 됩니다";
  if (info.alts === 0) return "맞교환만 가능 — 혼자 바꾸면 그날 인원·숙련도 규칙(" + info.rules.join(", ") + ")이 깨집니다";
  return "바꿀 수 있는 근무가 하나뿐입니다";
}

// '수정주의근무' 단추의 풀이 + 지금 표의 비율과 권고. 예전엔 상세 도구 안 '수정 전 확인' 칸에 따로 있었는데(고정·교환만·자유 칸 수),
// 표를 고치려는 사람은 그 칸이 아니라 이 단추를 본다 — 숫자는 걷고 권고 한 줄만 여기로 옮겼다(사용자 2026-11-16 "6개 정리").
const HATCH_BASE = "고치면 다른 규칙이 깨지는 칸을 표에 표시합니다 — 칸 왼쪽 위 ✕는 어느 근무로도 바꿀 수 없는 칸, ⇄는 맞교환으로만 바꿀 수 있는 칸";
function hatchTitle() {
  if (!FRAGILE || !ST || FRAGILE.round !== ST.round) return HATCH_BASE;
  if (!FRAGILE.done) return HATCH_BASE + "\n(지금 표를 점검하는 중입니다 — 40명 기준 약 10초)";
  const pct = FRAGILE.total ? Math.round(100 * FRAGILE.fixed / FRAGILE.total) : 0;
  // 비율 구간별로 말한다 — 필수 위반 0인 샘플 병동도 78%가 나오는데 "인원이 빠듯한 달"이라 하면 입력이 잘못됐나 의심한다
  // (2026-10-31 검토 A-18). 촘촘하다는 것은 규칙이 맞물렸다는 뜻이고, 인원 부족은 필수 위반이 남았을 때만 말한다.
  const hard = ST.report ? ST.report.hard_count : 0;
  const advice = pct >= 60
    ? (hard > 0 ? "필수 위반이 남은 데다 혼자 바꿀 칸도 적습니다 — 손 수정보다 맞교환·재생성이 안전합니다."
                : "규칙이 촘촘히 맞물린 표입니다 — 손 수정보다 맞교환이나 재생성이 안전합니다.")
    : pct >= 40 ? "절반 가까운 칸은 맞교환이나 재생성으로 바꾸는 편이 안전합니다."
    : "대부분 칸은 혼자서도 바꿀 수 있습니다.";
  return `${HATCH_BASE}\n지금 표: 전체 ${FRAGILE.total}칸 중 ${pct}%가 혼자서는 못 바꾸는 칸(✕ ${FRAGILE.row_fixed} · ⇄ ${FRAGILE.swap_only}). ${advice}`;
}
function paintFragile() {
  const tg = document.getElementById("hatchToggle");
  if (tg) tg.title = hatchTitle();
  const grid = document.getElementById("gridContent");
  if (!grid) return;
  grid.querySelectorAll("td.fragile-row, td.fragile-day, td.fragile-1").forEach(td => {
    td.classList.remove("fragile-row", "fragile-day", "fragile-1");
    if (td.dataset.fragileTitle !== undefined) {
      td.title = td.dataset.baseTitle || "";
      delete td.dataset.fragileTitle;
    }
  });
  if (!FRAGILE || !ST || FRAGILE.round !== ST.round) return;
  for (const key in FRAGILE.cells) {
    const info = FRAGILE.cells[key];
    const i = key.lastIndexOf(":");
    const sid = key.slice(0, i), day = key.slice(i + 1);
    const td = grid.querySelector(`td[data-pick="1"][data-sid="${CSS.escape(sid)}"][data-day="${CSS.escape(day)}"]`);
    if (!td) continue;
    td.classList.add(info.row ? "fragile-row" : (info.alts === 0 ? "fragile-day" : "fragile-1"));
    if (td.dataset.fragileTitle === undefined) td.dataset.baseTitle = td.title || "";
    td.dataset.fragileTitle = "1";
    td.title = (td.dataset.baseTitle ? td.dataset.baseTitle + "\n" : "") + fragileTitle(info);
  }
}

async function findSwap(sid, day, shift) {
  const round = ST && ST.round;
  let found;
  try {
    found = await api("/api/swap_candidates", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staff_id: sid, day, shift }),
    });
  } catch (e) { return; }
  // 답을 기다리는 사이 '입력 이동'으로 나갔거나 표를 다시 만들었으면 버린다 — 예전에는 표가 없는 채로 패널을 그리다 스크립트 오류가 났고
  // (무작위 누르기 점검 2026-12-19), 다시 만든 표 위에 지난 표의 맞교환 후보가 뜰 수 있었다.
  if (!ST || ST.round !== round) return;
  SWAP = found;
  renderSide();
  paintSwapMarks();
  const sec = $("#swapSec");
  if (sec) sec.scrollIntoView({ block: "nearest" });
  if (!SWAP.candidates.length) showToast(SWAP.reason || "맞교환 상대가 없습니다", true);
}

// 맞교환 상대를 찾는 동안, 상대가 될 수 있는 사람의 그날 칸에 노란 동그라미를 붙인다(위치 표시만 — 고르는 것은 패널의 비교
// 카드에서 한다: 야간·주말이 어떻게 바뀌는지 안 보고 고르게 하지 않으려고. 사용자 2026-11-14). 예전엔 상대가 패널 목록에만 나와
// 표에서 그 사람 줄을 다시 찾아야 했다. 내 칸에는 테두리를 둘러 어느 칸의 상대인지 보이게 한다. 닫거나 고르면 사라진다.
function paintSwapMarks() {
  gridContent.querySelectorAll("td.swap-cand, td.swap-origin").forEach(td => td.classList.remove("swap-cand", "swap-origin"));
  gridContent.classList.toggle("swap-on", !!SWAP);
  if (!SWAP || !ST) return;
  const cell = sid => [...gridContent.querySelectorAll(`td[data-day="${SWAP.day}"]`)].find(td => td.dataset.sid === sid);
  const mine = cell(SWAP.staff_id);
  if (mine) mine.classList.add("swap-origin");
  for (const c of SWAP.candidates || []) { const td = cell(c.partner); if (td) td.classList.add("swap-cand"); }
}

function renderSwap() {
  if (!SWAP) return "";
  const s = SWAP;
  let html = `<div class="side-sec" id="swapSec"><h3>맞교환 상대 <span class="count-badge">${s.candidates.length}명</span></h3>`;
  html += `<p class="fragile-note">${esc(s.staff_id)} ${s.day + 1}일 ${esc(s.current)} → ${esc(s.want)}. ` +
          `그 날 ${esc(s.want)}인 사람과 둘의 하루만 바꿉니다(두 칸). 새 필수 위반이 없는 상대만 보입니다.` +
          (s.candidates.length ? ` 표의 ${s.day + 1}일 열에서 <b>노란 동그라미</b>가 붙은 칸이 상대입니다.` : "") + `</p>`;
  if (!s.candidates.length) {
    html += `<p class="fragile-note">${esc(s.reason || "상대가 없습니다")}</p>`;
  } else {
    // 후보 비교 카드(GPT 11/2 보고서 X01) — 예전엔 "형평 +0.4"처럼 부호만 보여 좋아지는지 나빠지는지,
    // 왜 이 사람인지 알기 어려웠다. 두 사람의 야간·주말 근무 횟수가 전→후로 어떻게 바뀌는지와, 공평성이
    // 좋아지는지(편차 감소)를 말로 보여 준다. equity_delta는 after−before 편차라 작을수록 좋다 — 뒤집지 않는다.
    // 기본 3명, [모두 보기]로 전체. '원티드 보존 우선'은 보기 정렬만 바꾼다(추천 순서·재검사는 그대로).
    const row = sid => (ST.grid[sid] || []).slice();
    const tally = r => {
      let n = 0, w = 0;
      for (let d = 0; d < r.length; d++) { if (r[d] === "N" || r[d] === "NK") n++; if (ST.days[d] && ST.days[d].weekend && isWorkCode(r[d])) w++; }
      return { n, w };
    };
    const change = (b, a, label) => b === a ? "" : `${label} ${b}→${a}`;
    const me0 = row(s.staff_id), me1 = me0.slice(); me1[s.day] = s.want;
    const meB = tally(me0), meA = tally(me1);
    let list = s.candidates.map((c, k) => ({ c, k }));
    if (s.wishFirst) list.sort((x, y) => (x.c.breaks_wish - y.c.breaks_wish) || (x.k - y.k));
    const total = list.length, shown = s.showAll ? list : list.slice(0, 3);
    html += `<div class="swap-tools"><label><input type="checkbox" class="swap-sort"${s.wishFirst ? " checked" : ""}> 원티드 보존 우선으로 보기</label></div>`;
    html += '<ul class="swap-list swap-cards">';
    for (const { c, k } of shown) {
      const p0 = row(c.partner), p1 = p0.slice(); p1[s.day] = c.my_shift;
      const pB = tally(p0), pA = tally(p1);
      const mine = [change(meB.n, meA.n, "야간"), change(meB.w, meA.w, "주말 근무")].filter(Boolean).join(" · ") || "야간·주말 그대로";
      const theirs = [change(pB.n, pA.n, "야간"), change(pB.w, pA.w, "주말 근무")].filter(Boolean).join(" · ") || "야간·주말 그대로";
      const eq = c.equity_delta < 0 ? `<b class="good">공평성 좋아짐</b> (편차 ${c.equity_delta})`
        : c.equity_delta > 0 ? `<b class="bad">공평성 나빠짐</b> (편차 +${c.equity_delta})` : "공평성 변화 없음";
      const tags = [];
      if (c.breaks_wish) tags.push(`<span class="bad">${esc(c.partner)}의 원티드 칸이 깨짐</span>`);
      if (c.warnings.length) tags.push(`추가 검토 ${esc(c.warnings.join("·"))}`);
      html += `<li><div class="swap-head"><button class="swap-pick" data-sid="${escAttr(s.staff_id)}" data-day="${s.day}" data-partner="${escAttr(c.partner)}">` +
              `${esc(c.partner)} <span class="lv">Lv${c.partner_level}</span></button>` +
              `<span class="swap-rank">추천 ${k + 1}위</span></div>` +
              `<div class="swap-meta">${s.day + 1}일 ${esc(s.staff_id)} ${esc(s.current)}→${esc(s.want)}, ${esc(c.partner)} ${esc(c.partner_shift)}→${esc(c.my_shift)}</div>` +
              `<div class="swap-meta">${esc(s.staff_id)}: ${esc(mine)} / ${esc(c.partner)}: ${esc(theirs)}</div>` +
              `<div class="swap-meta">${eq}${tags.length ? " · " + tags.join(" · ") : ""}</div></li>`;
    }
    html += "</ul>";
    if (total > 3) html += `<div class="action-row"><button class="swap-more">${s.showAll ? "3명만 보기" : `모두 보기 (${total}명)`}</button></div>`;
    html += `<p class="fragile-note">추천은 고른 사람이 실제로 바꿀 수 있다는 뜻이 아닙니다 — 상대에게 먼저 물어보세요. 누르면 편집 목록에 올리기 전에 다시 검사합니다.</p>`;
  }
  const skipped = [];
  if (s.skipped_locked) skipped.push(`잠김·편집 중 ${s.skipped_locked}`);
  if (s.skipped_fragile) skipped.push(`고정 칸 ${s.skipped_fragile}`);
  if (s.skipped_cannot) skipped.push(`그 근무 불가 ${s.skipped_cannot}`);
  html += `<p class="fragile-note">검사 ${s.checked}명${skipped.length ? " · 제외: " + esc(skipped.join(", ")) : ""}</p>`;
  html += '<div class="action-row"><button class="swap-close">닫기</button></div></div>';
  return html;
}

async function stageSwap(sid, day, partner) {
  const before = snapshotGrid();
  try {
    ST = await api("/api/swap_stage", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staff_id: sid, day, partner }),
    });
    SWAP = null;
    render({ keepScroll: true });
    flashChanges(before);
    refreshFeedback();
    showToast(`${sid} ↔ ${partner} ${day + 1}일 맞교환을 편집 목록에 올렸습니다 — 두 칸만 바뀝니다`);
  } catch (e) {}
}

function render(opts) {
  if (!ST) return;
  // 미달 날 후보는 Worker에 따로 묻는다(수 십 ms~수 백 ms) — 그리기가 끝난 뒤 채운다.
  setTimeout(refreshFillHints, 0);
  const keepScroll = !!(opts && opts.keepScroll);
  const pos = keepScroll ? captureScroll() : null;
  // 미적용 편집이 하나도 없는 상태 = 지금 화면이 곧 기준값이다. 이 순간의 하단 통계를
  // 적어 두었다가, 편집으로 값이 달라진 칸에 점선을 둘러 보여준다(아래 통계 행).
  if (!(ST.pending && ST.pending.length)) BASE_FOOT = computeFootValues();
  $("#intake").style.display = "none";
  gridContent.style.display = "block";
  gridPane.classList.add("out-on");   // PC: 표만 스크롤하고 나머지(제목·파일 줄·표 보기)는 제자리 — style.css #gridPane.out-on
  sidePane.style.display = "block";
  setResultView(true);
  renderGrid();
  renderSide();
  paintFragile();
  restorePendingFocus();
  if (pos) {
    restoreScroll(pos);
    // 표가 커서 레이아웃이 한 박자 늦게 끝나거나(40명 × 31일), 브라우저의 스크롤
    // 앵커링이 뒤늦게 위치를 건드리는 경우가 있어 다음 프레임에 한 번 더 맞춘다.
    requestAnimationFrame(() => restoreScroll(pos));
    return;
  }
  // 모바일은 화면 전체가 스크롤되는 구조라, 생성 전 스크롤 위치가 그대로
  // 남으면 결과 화면이 맨 아래에서 시작한 것처럼 보인다 — 맨 위(근무표)로 리셋.
  window.scrollTo(0, 0);
  gridPane.scrollTop = 0;
}

// 바뀐 칸 깜빡이기 — 표가 제자리에 남게 되니(위) 이번엔 "눌렀는데 뭐가 달라졌지"가
// 문제가 된다. 고친 근무 칸과, 그 때문에 값이 달라진 하단 인원 숫자를 두세 번
// 깜빡여 둘의 연결을 눈으로 보여준다(인원 행은 표 맨 아래라 같이 안 보일 때가
// 많지만, 스크롤해 내려가도 애니메이션이 끝나기 전이면 여전히 깜빡이고 있다).
function snapshotGrid() {
  const grid = {};
  if (ST && ST.grid) for (const sid in ST.grid) grid[sid] = ST.grid[sid].slice();
  // 신입 칸도 같이 담는다 — 안 담으면 그 칸만 깜빡임 없이 조용히 바뀐다.
  if (ST && ST.team_b_grid) for (const n in ST.team_b_grid) grid[n] = ST.team_b_grid[n].slice();
  return { grid, foot: ST ? computeFootValues() : {} };
}

function blinkCell(el) {
  // 같은 칸을 연달아 고쳐도 매번 처음부터 깜빡이게 — 클래스를 그대로 두면
  // 브라우저가 "이미 그 애니메이션 중"으로 보고 다시 시작하지 않는다.
  el.classList.remove("flash-change");
  void el.offsetWidth;
  el.classList.add("flash-change");
}

function flashChanges(before) {
  if (!before || !ST || !ST.grid) return;
  const changed = new Set();
  const now = Object.assign({}, ST.grid, ST.team_b_grid || {});
  for (const sid in now) {
    const a = before.grid[sid];
    if (!a) continue;
    const b = now[sid];
    for (let d = 0; d < b.length; d++) if (a[d] !== b[d]) changed.add(sid + ":" + d);
  }
  if (!changed.size) return;
  gridContent.querySelectorAll("td[data-sid][data-day]").forEach(td => {
    if (changed.has(td.dataset.sid + ":" + td.dataset.day)) blinkCell(td);
  });
  const after = computeFootValues();
  gridContent.querySelectorAll("td[data-stat][data-day]").forEach(td => {
    const d = Number(td.dataset.day), k = td.dataset.stat;
    const a = before.foot[k], b = after[k];
    if (a && b && a[d] !== b[d]) blinkCell(td);
  });
}

// 근무 코드의 바탕색 — 범례의 보기 칸과 이름 강조의 요약 줄(personStripHtml)이 같이 쓴다. 표의 칸 색은 style.css(td.sd span …)가 정본이고
// 여기는 그것을 옮겨 적은 것이다. 어두운 바탕(N·NK·조)에는 흰 글자.
const CODE_COLOR = {D:"#BDD7EE", E:"#F8CBAD", N:"#1F3864", NK:"#7030A0", prn:"#C6E0B4", "8A":"#D9D9D9", "9A":"#BFBFBF", "10A":"#A6A6A6", T:"#B4C7E7", "연차":"#FFE699", "연1":"#FFF2CC", "연2":"#FFF2CC", "연3":"#FFF2CC", "연4":"#FFF2CC", "S/":"#9DC3E6", TW:"#A9D18E", "군":"#C9C9C9", "조":"#808080", "경":"#F4B6C2", "공":"#D0CECE", "병":"#F8C9C4", "휴":"#BFBFBF", "승":"#DDEBF7"};
const DARK_CODES = new Set(["N", "NK", "조"]);
function renderGrid() {
  const lockedSet = new Set(ST.locked);
  const pendingSet = new Set(ST.pending);
  const wantedSet = new Set(ST.wanted || []);
  // 위반 목록(사이드바)엔 있는데 그리드 어디인지 셀 하나하나 세어봐야 했던 문제 —
  // staff_id+day가 둘 다 있는 위반(H1-1/H1-4/H1-5처럼 특정 칸이 아니라 "그날 전체"를
  // 가리키는 항목은 staff_id가 없어 자연히 빠짐)만 해당 칸에 표시로 옮겨 붙인다.
  // H6-1처럼 "블록" 단위 규칙은 위반 데이터에 블록 시작일만 기록돼 있어, 지금은
  // 그 시작일 칸에만 표시된다(블록 전체가 아님 — 추후 필요하면 개선).
  const violMap = new Map();
  for (const v of (ST.report && ST.report.hard) || []) {
    if (!v.staff_id || !v.day) continue;
    const key = `${v.staff_id}:${v.day - 1}`;
    let ent = violMap.get(key);
    if (!ent) { ent = { strict: false, msgs: [] }; violMap.set(key, ent); }
    if (!v.best_effort) ent.strict = true;
    ent.msgs.push(`${v.rule} ${v.message}`);
  }

  // 표 위 한 줄 — 제목 · 병동·연월·인원·회차 · 파일 받기. 예전엔 제목, 연월, 상태 띠, 범례 두 줄, 안내 글, 돌아가기 버튼이
  // 차례로 쌓여 폰에서는 화면 절반을 지나서야 표가 시작됐다(사용자: "출력 쪽 너무 지저분하다", 2026-11-13).
  // 회차는 오른쪽 패널의 큰 숫자에서 여기로 내렸다 — 위반 수와 같은 무게로 볼 숫자가 아니다(GPT UI 검토 §04).
  const wardLabel = ST.ward_id ? `${esc(ST.ward_id)} · ` : "";
  let html = `<div class="out-head"><div class="out-title"><h2 class="output-title">2. 근무표 출력</h2>` +
    // 연월 줄과 단추들은 한 덩어리(.out-sub)로 묶는다 — 좁은 화면에서 줄이 넘어갈 때 단추만 혼자 한 줄을 차지하지 않고
    // 연월 옆에 붙어 내려간다(사용자 2026-11-14: 혼자 한 줄 먹으면 안 된다).
    `<span class="out-sub"><p class="output-subtitle">${wardLabel}${ST.year}년 ${ST.month}월 · ${ST.staff.length}명 · ` +
    `<span title="이 입력으로 표를 짜거나 고쳐 적용한 횟수 — 적용·재생성·되올리기마다 1씩 늘고, 내려받는 파일 이름 끝에 _r2처럼 붙습니다">${ST.round}회차</span></p>` +
    // 제목 줄의 단추 셋 — 범례 · 수정주의근무 · 🌙 야간만 보고 근무 만들기. 범례와 수정주의근무는 체크 상자가 있었는데 없앴다(사용자
    // 2026-11-22: "야간처럼 단추를 누르는 것 자체가 효력"). 옆의 야간 단추는 누르면 바로 되는데 이 둘만 상자를 맞춰 눌러야 하는 것처럼
    // 보였다. 켜진 것은 단추가 칠해져 보이고(aria-pressed), 한 번 더 누르면 꺼진다. 야간은 셋 중 맨 오른쪽 — 보기만 바꾸는 둘이 앞에,
    // 화면을 바꾸는 단추가 뒤에 선다(같은 날). 셋은 한 덩어리(.out-checks)라 폰에서 줄이 넘어갈 때 같이 내려간다.
    // 범례는 색 18가지가 두 줄이라 접어 두고(기본 꺼짐, 기억 안 함), 집계 열 전체·그 밖 코드 줄은 늘 보인다(2026-11-13).
    // '전체 화면'은 이 줄의 맨 앞, 범례 앞이다(사용자 2026-12-18: "전체 화면 버튼 같은 줄 범례 앞으로" — 처음에는 제목 옆에 두었다).
    // 넷이 1280px 창에서 한 줄에 서도록 그 폭에서는 파일 줄의 '엑셀 수정본 되올리기'를 '되올리기'로 줄인다(style.css @container).
    `<span class="out-checks">${tableFullBtn()}<button type="button" class="legend-toggle" data-view="legend" aria-pressed="${viewOpt("legend") ? "true" : "false"}" ` +
      `title="근무 색과 표시(고정·미적용 편집·원티드·위반·수정주의근무)의 뜻, 누르는 법을 표 위에 펼칩니다 — 한 번 더 누르면 접습니다">범례</button>` +
    // 수정주의근무 — 고치면 다른 규칙이 깨지는 칸에 기호를 얹는다(✕ = 바꿀 수 없음, ⇄ = 맞교환으로만). 예전 이름은 '빗금'이었는데
    // 무늬의 이름이지 뜻이 아니라서 무엇을 켜는지 읽히지 않았다(사용자 2026-11-14). 하루 동안은 늘 켜 두었는데 표의 절반에
    // 기호가 얹혀 촘촘했다 — 칸을 손으로 고칠 때만 켜면 된다. 기본은 꺼짐, 기기에 기억.
    `<button type="button" class="legend-toggle" id="hatchToggle" data-view="hatch" aria-pressed="${viewOpt("hatch") ? "true" : "false"}" ` +
      `title="${escAttr(hatchTitle())}">수정주의근무</button>${nightEnterBtn()}${wantedFirstResultChk()}${historyBtns()}</span></span></div>` +
    // (2026-11-14 한나절 동안 여기에 '추가검토' 체크가 있었다 — 추가 검토 표식을 켜고 끄는. 같은 날 없앴다: 표식을 눈에 덜 띄는
    //  밑줄로 바꾸고 늘 보이게 했다. 뜻은 범례에 있다.)
    fileBarHtml() + `</div>`;
  if (lastConfigWarning) {
    html += `<p class="carry-warning">⚠ ${esc(lastConfigWarning)}</p>`;
  }
  // 원티드 우선으로 만든 표 — 빨강이 '못 짠 것'이 아니라 '신청을 먼저 받은 결과'일 수 있다는 것을 표 위에 남긴다. 모르고 보면 엔진이
  // 최소인력을 못 지킨 줄 안다.
  if (ST.params_summary && ST.params_summary.wanted_first) {
    html += `<p class="carry-warning">🙋 원티드 우선으로 만든 근무표입니다 — 최소인력보다 신청(휴무·연차·근무)을 먼저 반영해, 인원이 모자란 날이 빨간 필수 위반으로 남을 수 있습니다.</p>`;
  }
  // 인력난 안내는 결과를 볼 때도 남아 있어야 한다 — 위반이 왜 남았는지에 대한 답이라,
  // 대기화면에서 스쳐 지나가고 말면 파트장은 "왜 위반이 있지"만 보게 된다.
  // 그 아래에 **무엇이** 모자란지 한 줄씩(엔진 staffing_checks의 lines) — 어느 근무를 설 사람이 모자란지, 어느 날이 비는지.
  // "인원이 부족합니다"만으로는 파트장이 할 수 있는 것이 없다.
  if (lastStaffing && lastStaffing.message) {
    const lines = (lastStaffing.lines || []).filter(t => !lastStaffing.message.startsWith(t));
    html += `<p class="carry-warning" id="staffingNote">⚠ ${esc(lastStaffing.message)}` +
      lines.map(t => `<br><span class="staffing-line">· ${esc(t)}</span>`).join("") + `</p>`;
  }
  // 지정 인원을 산술적으로 못 채우는 경우 — 인력 압박과 별개로 알려준다. 하드 규칙이라
  // 못 채우면 위반이 남는데, 인원이 모자라서 못 채우는 것은 다시 돌려도 안 된다.
  if (lastStaffing && lastStaffing.designated && lastStaffing.designated.message) {
    html += `<p class="carry-warning">⚠ ${esc(lastStaffing.designated.message)}</p>`;
  }
  // 어떤 배정으로도 남는 위반의 하한(엔진 feasibility_bounds) — "다시 만들면 되나"에 대한
  // 답이라 결과 화면에 붙인다. 문구는 엔진이 만든 것을 그대로 쓴다.
  if (lastStaffing && lastStaffing.bounds && lastStaffing.bounds.message) {
    html += `<p class="carry-warning">⚠ ${esc(lastStaffing.bounds.message)}</p>`;
  }
  // 표 위 상태 띠 — 폰에서는 '확인할 문제'(옛 검증 요약)가 표 40행 아래(약 1,900px)라 생성 직후 보이는 것이
  // 표 머리뿐이었다(2026-10-31 검토 A-11). 누르면 그 자리로 간다. PC에서도 같은 자리에 둔다.
  // 탭 단추는 한 벌만 보인다(사용자 2026-11-13: 폰에서 표 위와 아래에 두 번 떠 있었다). PC는 오른쪽 패널 맨 위(.side-tabs),
  // 폰은 #main 맨 위의 띠(#resultStrip — index.html에 자리가 있다)다. 폰의 띠는 표와 패널을 내리는 내내 화면 위에 붙어 있어서
  // 패널 안에 같은 단추를 또 둘 필요가 없다(폰에서는 .side-tabs를 숨긴다 — style.css).
  renderResultStrip();
  // 범례는 이달 표에 실제로 나온 코드만 — 20색을 다 늘어놓으면 두 줄을 차지해 표가 17행밖에 안
  // 보였다(2026-10-31 검토 C 1-7). 이름 옆 '지'·'밤' 배지와, 날짜·이름이 눌린다는 것도 여기 적는다
  // (툴팁은 폰에서 볼 수 없다, A-17).
  html += nightStageBar();
  html += fullPendBar();
  html += `<div class="legend legend-fold" id="legendFold">`;
  const legendColor = CODE_COLOR;
  const usedCodes = dutyColumns().filter(c => c !== "OFF" && legendColor[c]);
  // 범례는 줄마다 이름표가 붙은 작은 표다 — 근무 · 칸 표시 · 고칠 때 · 이름 옆 · 누르면. 보기 칸(.lg-s)은 표의 칸과 같은 CSS 규칙을
  // 같이 쓴다(style.css에서 td.viol-hard::after, .lg-hard::after처럼 묶었다) — 표식을 바꾸면 범례도 저절로 따라온다.
  // 예전엔 색 상자와 글을 한 줄에 줄줄이 이어 붙인 나열이라 무엇이 무엇의 설명인지 읽히지 않았다(사용자 2026-11-14: "안 예뻐, 안 깔끔").
  // 보기 칸에 표의 클래스(td.viol-soft 등)를 쓰지 않는 이유: paintFragile·paintSwapMarks가 #gridContent의 그 클래스를 지우고 다시
  // 붙이며, 화면 점검도 그 클래스로 표의 칸을 센다 — 범례의 보기가 섞이면 둘 다 틀린다.
  const sample = (txt, cls, bg) => `<span class="lg-s ${cls || ""}"${bg ? ` style="background:${bg};color:${DARK_CODES.has(txt) ? "#fff" : "#1C2523"}"` : ""}>${esc(txt)}</span>`;
  const item = (smp, label) => `<span class="lg-it">${smp}<span class="lg-t">${label}</span></span>`;
  const row = (head, body) => `<div class="lg-row"><span class="lg-h">${head}</span><div class="lg-items">${body}</div></div>`;
  const D = legendColor.D;
  // 세 줄이다(사용자 2026-11-16: "지금 총 5줄인데 줄여 봐") — 따로 한 줄씩이던 '이름 옆'과 '누르면'을 위 두 줄의 오른쪽 빈자리로
  // 옮겼다. PC에서는 줄마다 한 줄로 들어가고, 폰에서는 오른쪽 덩어리(.lg-side·.lg-note)가 그 줄 안에서 아래로 내려간다.
  const nameMarks = (ST.staff.some(s => s.is_designated) ? item(`<span class="desig-mark">지</span>`, "지정 가능자") : "") +
                    (ST.staff.some(s => s.is_night_leader) ? item(`<span class="desig-mark nl-mark">밤</span>`, "야간리더") : "");
  html += row("근무", usedCodes.map(k => sample(k, "", legendColor[k])).join("") +
    item(sample("/", "lg-off"), "오프") + item(sample("X", "lg-off lg-want"), "원티드오프") +
    (nameMarks ? `<span class="lg-side"><span class="lg-sub">이름 옆</span>${nameMarks}</span>` : ""));
  html += row("칸 표시",
    item(sample("D", "lg-want", D), "원티드 반영") + item(sample("D", "lg-lock", D), "확정(고정)") +
    item(sample("D", "lg-pend", D), "미적용 편집") + item(sample("D", "lg-hard", D), "필수 위반") +
    item(sample("D", "lg-soft", D), "추가 검토") +
    `<span class="lg-note legend-tap">누르면 — <b>날짜</b> 그날 병동 · <b>이름</b> 그 사람 한 달 강조 · <b>칸</b> 근무 바꾸기</span>`);
  html += row("고칠 때",
    item(sample("D", "lg-x", D), "바꿀 수 없음") + item(sample("D", "lg-sw", D), "맞교환만 가능") +
    item(sample("D", "lg-cand", D), "맞교환 상대") +
    `<span class="lg-note">✕·⇄는 '수정주의근무'를 켰을 때 · 동그라미는 '맞교환 상대 찾기' 중에만</span>`);
  html += "</div>";

  // OCS 형식과 같은 계산열(잔휴·D/E/N·금월·Lv) — 전부 현재 화면 그리드(미적용 편집 포함)로
  // 매번 다시 계산하므로, 칸을 수정하면 재생성 없이도 즉시 값이 바뀐다.
  // ®·ⓡ·T연·R연·부서는 병원 OCS 원본에도 있는 열이라 자리(헤더)는 맞춰서 보여주지만,
  // 이 앱이 추적하지 않는 병원 HR 전용 데이터라 값은 항상 빈칸이다(다운로드 파일과 동일하게
  // ®·ⓡ 자리는 표시하고, T연·R연·부서는 어차피 안 쓰는 인사행정 항목이라 생략).
  // 그리드 자체 스크롤 컨테이너(.grid-scroll)로 감싸지 않으면, 계산열이 늘어 넓어진 표가
  // 모바일에서 페이지 전체를 옆으로 밀어버려(#gridPane이 모바일 화면에서는 overflow:visible이라
  // 표 폭이 그대로 새어나감) 사용법 팝업 같은 position:fixed 요소의 위치가 틀어지는 부작용이 있었다.
  const holCount = ST.days.filter(d => d.weekend).length;
  html += `<div class="grid-scroll"><table class="grid${ST.night_stage ? " night-only" : ""}"><thead><tr><th class="nm">이름</th>` +
    '<th class="stat-col">잔휴<br>전월</th><th class="stat-col">잔휴<br>이후</th>';
  ST.days.forEach((d, i) => { html += `<th class="day-head ${d.weekend ? "we" : ""}" data-day="${i}" role="button" tabindex="0" title="누르면 그날 병동 보기">${d.n}<br>${d.dow}</th>`; });
  // 듀티별 횟수 — D·E·N만이 아니라 이 달 표에 나온 모든 근무 코드를 열로 붙인다.
  // 다운로드 엑셀의 '듀티별 횟수' 블록과 같은 순서·같은 셈법(코드가 적힌 날 수)이다.
  const dutyCols = dutyColumns();
  for (const code of dutyCols) {
    html += `<th class="stat-col" title="${escAttr(`이번 달 ${code} 횟수(코드가 적힌 날 수)`)}">${esc(code)}</th>`;
  }
  html += '<th class="stat-col burden" title="주말·공휴일에 근무한 날 수">주말</th>' +
    '<th class="stat-col burden" title="이번 달 가장 길게 이어진 연속근무 일수(전월 말에서 이어진 것 포함). 상한을 넘으면 빨강">연속</th>' +
    '<th class="stat-col burden" title="야간 횟수 / 개인 목표(4 또는 6, 야간전담 15). 목표와 다르면 노랑">야간</th>';
  html +=
    '<th class="stat-col" title="병원 HR 전용 항목 — 이 앱은 값을 추적하지 않아 항상 빈칸입니다">®</th>' +
    '<th class="stat-col" title="병원 HR 전용 항목 — 이 앱은 값을 추적하지 않아 항상 빈칸입니다">ⓡ</th>' +
    '<th class="stat-col">금월</th><th class="stat-col">Lv</th>';
  html += "</tr></thead><tbody>";

  for (const s of ST.staff) {
    const row = ST.grid[s.id];
    const dutyCnt = {};
    for (const code of dutyCols) dutyCnt[code] = 0;
    let offCnt = 0;
    for (const v of row) {
      if (v === "OFF") offCnt++;
      if (v in dutyCnt) dutyCnt[v]++;
    }
    const offBefore = s.off_balance || 0;
    const offAfter = Math.round((offBefore + holCount - offCnt) * 100) / 100;
    // 지정 가능자는 이름 옆에 작은 '지' 표를 단다. .role(직급·Lv)은 폰에서 숨기지만
    // 이건 안 숨긴다 — 하단 '지정 인원' 행이 미달로 빨개졌을 때, 누구를 넣으면 되는지
    // 찾을 수 있는 유일한 단서라서다.
    const desigMark = s.is_designated
      ? '<span class="desig-mark" title="지정 가능(가능근무에 &#39;지정&#39;)">지</span>' : "";
    // 야간리더도 같은 이유로 이름 옆에 단다 — N조 레벨 줄이 빨개졌을 때 누구를
    // 밤에 넣으면 풀리는지 찾을 단서가 이것뿐이다.
    const nlMark = s.is_night_leader
      ? '<span class="desig-mark nl-mark" title="야간리더 — 이 사람이 선 밤은 숙련도 4 이상 조건을 채운 것으로 봅니다">밤</span>' : "";
    // 이름을 누르면 그 사람 줄이 강조되고 표 위에 한 달 요약이 뜬다(아래 '이름 강조'). 값은 data-*에만.
    const hl = s.id === HL_SID;
    html += `<tr${hl ? ' class="hl-row"' : ""}><td class="nm" data-person="${escAttr(s.id)}" tabindex="0" role="button" aria-pressed="${hl}" ` +
      `title="누르면 이 사람의 한 달이 강조됩니다 — 한 번 더 누르면 풀립니다">${esc(s.id)}${desigMark}${nlMark}` +
      `<span class="role">${s.role} Lv${s.level}</span></td>` +
      `<td class="stat-col">${offBefore}</td><td class="stat-col">${offAfter}</td>`;
    for (let d = 0; d < ST.num_days; d++) {
      const v = row[d];
      const key = `${s.id}:${d}`;
      const cls = ["cell", shiftClass(v)];
      const isWanted = wantedSet.has(key);
      if (lockedSet.has(key)) cls.push("locked");
      if (pendingSet.has(key)) cls.push("pending");
      if (isWanted) cls.push("wanted");
      // 야간만 보는 화면: 야간과 '정해 둔 칸'(고정한 칸·방금 고친 칸)만 보이고 나머지는 가린다 — 가려진 칸은 '아직 안 정함'이다.
      // 서버가 내보내는 '야간만 받은 파일'도 같은 칸만 담는다(bridge._night_view_cells).
      const undecided = ST.night_stage && !NIGHT_CODES.has(v) && !lockedSet.has(key) && !pendingSet.has(key);
      if (undecided) cls.push("night-dim");
      const viol = violMap.get(key);
      let title = "";
      if (viol) {
        cls.push(viol.strict ? "viol-hard" : "viol-soft");
        title = ` title="${escAttr(viol.msgs.join("\n"))}"`;
      }
      // 파트장 행도 고칠 수 있다. 근무는 평일 8A로 고정 배정되지만 파트장도 연차·
      // 병가를 쓰므로, 표에 그렇게 적을 길이 있어야 한다 — 예전엔 이 행만 회색으로
      // 잠겨 있어 파트장이 쉬는 날을 근무표에 넣을 방법이 아예 없었다.
      // 고를 수 있는 것은 휴가 계열과 8A뿐이다(D/E/N은 파트장 자리가 아니다 —
      // openPicker에서 거르고, 서버도 같은 기준으로 한 번 더 막는다).
      // 마우스 없이도 고칠 수 있어야 한다 — 예전엔 td에 클릭만 걸려 있어 키보드만
      // 쓰는 사람은 이 앱의 핵심 기능(칸 수정)에 아예 닿을 수 없었다.
      const aria = `${s.id} ${d + 1}일 ${undecided ? "아직 안 정함" : (shiftText(v, isWanted) || "빈칸")}`;
      html += `<td class="${cls.join(" ")}" data-sid="${escAttr(s.id)}" data-day="${d}"${title}` +
              ` data-pick="1" tabindex="0" role="button" aria-label="${escAttr(aria)}">` +
              `<span>${esc(shiftText(v, isWanted))}</span></td>`;
    }
    html += dutyCols.map(code => `<td class="stat-col">${dutyCnt[code]}</td>`).join("");
    if (s.is_partjang) {
      html += '<td class="stat-col">–</td><td class="stat-col">–</td><td class="stat-col">–</td>';
    } else {
      const b = burdenOf(s, row);
      const maxC = (ST.params_summary && ST.params_summary.max_consecutive_work) || 5;
      const runCls = b.maxRun > maxC ? " stat-short" : "";
      const tgt = s.night_target;
      const nightTxt = tgt == null ? String(b.nights) : `${b.nights}/${tgt}`;
      const nightCls = (tgt != null && b.nights !== tgt) ? " stat-warn" : "";
      const pv = (ST.prev_burden || {})[s.id];
      const wkTip = `주말·공휴일 근무 ${b.weekend}일` + (pv ? ` (지난달 ${pv.weekend}일)` : "");
      html += `<td class="stat-col burden" data-burden="weekend" title="${escAttr(wkTip)}">${b.weekend}</td>` +
        `<td class="stat-col burden${runCls}" data-burden="run" title="${escAttr(`최장 연속근무 ${b.maxRun}일 (상한 ${maxC}일)`)}">${b.maxRun}</td>` +
        `<td class="stat-col burden${nightCls}" data-burden="night" title="${escAttr((tgt == null ? `야간 ${b.nights}회` : `야간 ${b.nights}회 / 목표 ${tgt}회`) + (pv ? ` (지난달 ${pv.nights}회)` : ""))}">${nightTxt}</td>`;
    }
    html += `<td class="stat-col">–</td><td class="stat-col">–</td>` +
      `<td class="stat-col">${holCount}</td><td class="stat-col">${s.level}</td>`;
    html += "</tr>";
  }
  // B팀(신입) — 스케줄링에는 전혀 관여하지 않는 이름뿐인 목록이라 서버 grid에 없다.
  // 화면에는 구분행 + 빈칸 행으로만 보여준다(파트장이 엑셀에서 직접 배정하는 용도라
  // 여기서는 편집 대상이 아니다 — 파트장 행과 같은 disabled 처리).
  if (ST.team_b && ST.team_b.length) {
    const totalCols = 3 + ST.num_days + tailStatCount();  // 이름 + 잔휴2 + 날짜 + 계산열
    html += `<tr class="team-b-divider"><td colspan="${totalCols}">B팀(신입)</td></tr>`;
    for (const name of ST.team_b) {
      const bRow = (ST.team_b_grid && ST.team_b_grid[name]) || [];
      html += `<tr><td class="nm">${esc(name)}<span class="role">B팀</span></td>` +
        `<td class="stat-col">–</td><td class="stat-col">–</td>`;
      for (let d = 0; d < ST.num_days; d++) {
        const v = bRow[d] || "";
        // 신입 칸은 파트장이 직접 채운다 — 엔진이 배정하지 않으므로 고쳐도 다시 계산할
        // 것이 없고, 그래서 '미적용 편집'으로 쌓지 않고 바로 반영한다(data-teamb).
        html += `<td class="cell ${shiftClass(v)}" data-sid="${escAttr(name)}" data-day="${d}"` +
                ` data-teamb="1" data-pick="1" tabindex="0" role="button"` +
                ` aria-label="${escAttr(`${name} ${d + 1}일 ${shiftText(v) || "빈칸"}`)}">` +
                `<span>${esc(shiftText(v))}</span></td>`;
      }
      html += blankTailCells();
      html += "</tr>";
    }
  }
  html += renderDailyLevelFootRows();
  html += "</tbody></table></div>";
  gridContent.innerHTML = html;
  paintHighlight();    // 강조하던 사람이 있으면 표 위 요약 줄을 다시 단다(줄의 띠는 위에서 같이 그렸다). 그 사람이 표에 없으면 푼다
  paintSwapMarks();     // 표를 다시 그려도 찾는 중인 맞교환 상대 표시는 남는다(SWAP이 비었으면 아무것도 안 붙는다)
  $("#backToInputBtn").onclick = () => {
    // 손으로 고친 칸(미적용 편집·되올린 수정본의 고정 칸)은 돌아가는 순간 사라지고,
    // 다시 생성해도 돌아오지 않는다 — 같은 입력이면 같은 근무표가 나오지만 고친 칸은
    // 입력이 아니다. 예전엔 묻지 않고 지웠다(2026-10-13 화면 훑기).
    const edited = (ST.pending && ST.pending.length) || (ST.locked && ST.locked.length);
    if (edited && !confirm(
        `손으로 고친 칸이 ${(ST.pending || []).length + (ST.locked || []).length}개 있습니다 — ` +
        `입력으로 돌아가면 이 수정은 사라지고, 다시 생성해도 돌아오지 않습니다.\n` +
        // 야간만 보기에는 '고친 칸만 바꾸기'·'위반 없게 재생성'이 없다 — 그 화면에 있는 단추를 말한다(2026-11-23 독립 검증)
        ((ST.pending || []).length ? (ST.night_stage ? `남겨두려면 먼저 "나머지 자동 생성"으로 확정하거나, "야간만 받기"로 지금 화면을 내려받아 두세요.`
                                                       : `남겨두려면 먼저 "고친 칸만 바꾸기"나 "위반 없게 재생성" 뒤 내려받아 두세요.`)
                                    : `출력①②를 아직 안 받으셨다면 먼저 내려받아 두세요.`) +
        `\n\n그래도 돌아가시겠습니까?`)) return;
    ST = null;
    HL_SID = null;   // 이름 강조는 이 표를 보는 동안의 것이다 — 입력으로 돌아갔다 새로 만든 표(다른 파일일 수도 있다)에 따라가지 않는다
    gridContent.style.display = "none";
    gridContent.innerHTML = "";
    gridPane.classList.remove("out-on");
    renderResultStrip();   // ST가 없으면 띠를 치운다
    $("#intake").style.display = "block";
    sidePane.style.display = "none";
    setResultView(false);
    nextMonthCardOn = false;
    SIDE_TAB = null;   // 다음 표는 기본 탭부터(필수 위반이 있으면 그 탭)
  };
}

// 결과 화면 표시(body.result-view). 예전엔 여기서 머리의 보안 띠 글을 한 줄로 줄였다 — 그 띠는 2026-11-13에 뺐다.
function setResultView(on) {
  document.body.classList.toggle("result-view", on);
  if (!on) setTableFull(false);   // 표만 전체 화면은 결과 화면 안의 것이다 — 입력으로 가면 머리줄·입력 칸이 감춰진 채 남으면 안 된다
}
// 상태 띠 — 누르면 오른쪽 패널의 그 자리로(폰에서는 아래로 스크롤). 값은 data-*에, 클릭은 위임으로.
// ================================================================ 야간 먼저(N only)
// 1단계(night_stage): 야간(N·NK) 말고는 칸을 비워 그린다 — 값은 그대로라 눌러서 바꿀 수 있다.
// 2단계: [야간 확정 → 나머지 짜기] = confirm_nights(야간·그 뒤 휴식·S/ 고정) 다음 regenerate. 확정 뒤에는
// 서버가 nights_fixed라 어떤 재생성으로도 새 야간이 생기지 않는다. 버튼 값은 data-night에만(인라인 핸들러 금지).
const NIGHT_CODES = new Set(["N", "NK"]);

// 야간 먼저(N only)로 들어가는 단추 — 제목 줄의 셋 가운데 맨 오른쪽(사용자 2026-11-22; 이틀 동안은 '범례' 앞이었다). 이름은
// '🌙 야간만 보고 근무 만들기' — '야간만 보기'로는 보기만 바꾸는 단추로 읽혀, 야간부터 맞추고 나머지를 만드는 길인 줄 몰랐다(같은 날).
// 들어간 화면의 이름은 그대로 '야간만 보기'다(표 위의 띠·되돌리기 기록·반려 문구). 하루 동안은 표의
// '이름' 머리 칸 안에 있었는데 작고 표에 묻혀 눈에 안 띄었다. 제목 줄에 두면 좁은 노트북 폭에서 왼쪽 덩어리가 한 줄 더 길어지는데,
// 파일 받기 줄은 제목과 같은 높이에 붙여 둔다(style.css의 .out-head 위 맞춤) — 가운데 맞춤이면 그만큼 아래로 내려가 보였다.
// 야간 단계이거나 야간을 확정한 뒤에는 표 위의 띠가 그 일을 하므로 숨긴다. 누르면 지금 표에서 야간만 보인다(값은 그대로).
// 되돌리기 — 고치기 시작하면(되돌릴 단계가 생기면) 나타난다(사용자 2026-11-20). '되돌리기'는 가장 최근 조작 하나를,
// '처음으로'는 처음 만든 표까지 전부 되돌린다. 한 단계 = 한 번 누른 조작(칸 하나 고치기, 고친 칸만 바꾸기, 위반 없게 재생성,
// 되올리기, 야간만 보기, 나머지 자동 생성 …). 무엇을 되돌리는지는 단추의 풀이와 누른 뒤의 알림에 적는다. 이력은 서버(Worker)가 든다.
function historyBtns() {
  const h = ST.history || { steps: 0 };
  if (!h.steps) return "";
  // 둘은 한 덩어리(.hist-group)로 묶는다 — 줄이 넘어갈 때 하나만 떨어지지 않고 같이 내려간다.
  return `<span class="hist-group"><button type="button" class="hist-btn" id="undoBtn" title="가장 최근에 한 것을 되돌립니다 — ${escAttr(h.last || "")}">↶ 되돌리기 <small>${h.steps}</small></button>` +
    `<button type="button" class="hist-btn" id="undoAllBtn" title="처음 만든 표로 돌아갑니다 — 지금까지 한 ${h.steps}단계를 모두 되돌립니다">⏮ 처음으로</button></span>`;
}
async function undoStep() {
  try {
    const next = await api("/api/history/undo", { method: "POST" });
    ST = next; SWAP = null; uploadedMonthRound = -1;
    render({ keepScroll: true });
    refreshFragile();
    const left = (ST.history || {}).steps || 0;
    showToast(`되돌렸습니다 — ${next.undone || "직전 조작"}` + (left ? ` (더 되돌릴 수 있는 단계 ${left})` : " (처음 만든 표입니다)"));
  } catch (e) { /* 오류 문구는 api()가 띄웠다 */ }
}
async function undoAll() {
  const n = (ST.history || {}).steps || 0;
  if (!n) return;
  if (!confirm(`처음 만든 표로 돌아갑니다.\n\n지금까지 한 ${n}단계(고친 칸·적용·재생성 등)가 모두 사라지고, 이것은 되돌릴 수 없습니다.\n\n돌아가시겠습니까?`)) return;
  try {
    ST = await api("/api/history/reset", { method: "POST" });
    SWAP = null; uploadedMonthRound = -1;
    render({ keepScroll: true });
    refreshFragile();
    showToast(`처음 만든 표로 돌아갔습니다 — ${n}단계를 되돌렸습니다`);
  } catch (e) { /* 오류 문구는 api()가 띄웠다 */ }
}
delegateClick(document.getElementById("gridContent"), "#undoBtn", () => undoStep());
delegateClick(document.getElementById("gridContent"), "#undoAllBtn", () => undoAll());

function nightEnterBtn() {
  if (ST.night_stage || ST.nights_fixed) return "";
  return `<button type="button" class="night-enter" id="nightEnterBtn" ` +
    `title="야간과 정해 둔 칸만 보이게 합니다 — 칸을 정하거나 '야간만 받기'로 받아 엑셀에서 고쳐 올린 뒤 '나머지 자동 생성'. 그만두려면 '전체 보기'. 고치는 중인 칸이 있으면 먼저 적용하거나 취소해야 들어갈 수 있습니다.">` +
    `🌙 야간만 보고 근무 만들기</button>`;
}

// 결과 화면의 '🙋 원티드 우선' — 야간 단추의 오른쪽(사용자 2026-12-18: "야간만 보기 우측에 원티드 우선 옵션 넣어줘. 입력화면과 같은
// 옵션으로 반영되게 … 내가 클릭해서 해제하면 해제되는 거야"). 입력 화면의 체크(#wantedFirstChk)와 **같은 값**이다 — 한쪽을 바꾸면
// 다른 쪽도 바뀌고 이 브라우저가 기억한다. 지금 표는 다시 짜지 않는다: 다음에 다시 만들 때(위반 없게 재생성 · 나머지 자동 생성 ·
// 되올리기 뒤 재생성)부터 반영된다. 야간만 보는 화면에서도 보인다(야간 단추는 그때 사라지지만 이것은 남는다 — '나머지 자동 생성'이
// 이 값을 쓴다). 받은 문의를 보는 화면에서는 그리지 않는다. 값은 엔진의 설정(ST.wanted_first_next)을 따른다.
function wantedFirstResultChk() {
  if (VOC_VIEW) return "";
  const on = !!ST.wanted_first_next;
  return `<label class="wf-result${on ? " on" : ""}" id="wantedFirstResult" title="최소인력이 모자라도 휴무·연차·근무 신청을 먼저 반영합니다(입력 화면의 같은 옵션). ` +
    `지금 표는 그대로이고, 다음에 다시 만들 때부터 반영됩니다 — 위반 없게 재생성 · 나머지 자동 생성 · 되올리기 뒤 재생성.">` +
    `<input type="checkbox" id="wantedFirstResultChk"${on ? " checked" : ""}> <span class="wf-ico" aria-hidden="true">🙋</span> 원티드 우선</label>`;
}
async function setWantedFirst(on, from) {
  const inp = $("#wantedFirstChk");
  if (inp) inp.checked = on;
  saveSettings();
  if (!ST || VOC_VIEW) return;
  try {
    ST = await api("/api/wanted_first", { method: "POST", body: JSON.stringify({ on }) });
    if (from === "result") render({ keepScroll: true });
    showToast(`원티드 우선 ${on ? "켬" : "끔"} — 지금 표는 그대로입니다. 다음에 다시 만들 때부터 반영됩니다`);
  } catch (e) { /* 오류 문구는 api()가 띄웠다 */ }
}
document.getElementById("gridContent").addEventListener("change", (ev) => {
  const t = ev.target;
  if (t && t.id === "wantedFirstResultChk") setWantedFirst(!!t.checked, "result");
});

function nightStageBar() {
  if (ST.night_stage) {
    const pend = (ST.pending || []).length;
    // 할 수 있는 일 셋을 그대로 적는다(사용자 2026-11-20): ① 칸을 눌러 정하기(야간뿐 아니라 아무 근무나) ② 받아서 엑셀에서
    // 고쳐 되올리기 ③ 정한 것은 두고 나머지 자동 생성. 전체 표를 본 뒤에 들어오는 길이라 ③이 무엇을 바꾸는지도 여기서 말한다.
    return `<div class="night-stage-bar" id="nightStageBar"><span class="grow"><b>🌙 야간만 보기</b>` +
      `야간과 정해 둔 칸만 보입니다(빈칸 = 아직 안 정함). 칸을 눌러 근무를 정하거나, 위의 <b>야간만 받기</b>로 받아 엑셀에서 고쳐 <b>되올리기</b> 하세요.` +
      ` <b>나머지 자동 생성</b>을 누르면 보이는 칸과 야간 뒤 휴식은 그대로 두고 빈칸을 다시 짭니다 — 들어오기 전에 보던 낮번·저녁번은 바뀝니다.` +
      `${pend ? ` 방금 고친 칸 ${pend}개도 그때 함께 고정됩니다.` : ""}` +
      ` 야간이 모자란 날은 채우지 않고 빨강(필수 위반)으로 남습니다.` +
      ` 위반 숫자와 '필수 위반'·'추가 검토' 탭은 <b>야간 관련 규칙만</b> 셉니다` +
      `${ST.report && ST.report.hidden_count ? `(주간 등 나머지 ${ST.report.hidden_count}건은 나머지를 짠 뒤 다시 셉니다)` : ""}.</span>` +
      `<button type="button" class="primary small" data-night="confirm">나머지 자동 생성</button>` +
      // 확정한 표에서 다시 들어온 것이면 나가도 확정은 그대로다(고친 칸은 고치는 중인 칸으로 남는다)
      `<button type="button" class="small" data-night="all"${ST.night_reentry ? ` title="야간 확정은 그대로 둔 채 전체 표로 돌아갑니다. 여기서 고친 칸은 '고치는 중'으로 남습니다"` : ""}>` +
      // 처음 들어온 야간 화면에서 나가는 단추는 '전체 보기'다(사용자 2026-11-26 "전체 보기(확정 안 함)의 확정 안 함 지우기").
      // 확정한 표에서 다시 들어온 경우만 '(확정 유지)'를 붙인다 — 나가도 확정이 그대로라는 것은 알려야 한다.
      `${ST.night_reentry ? "전체 보기(확정 유지)" : "전체 보기"}</button></div>`;
  }
  if (ST.nights_fixed) {
    return `<div class="night-stage-bar" id="nightStageBar"><span class="grow"><b>🌙 야간 확정됨</b>` +
      // '야간은 그대로'라고만 적혀 있었는데, 전체 표에서 야간 칸을 직접 고치면 고친 대로 바뀐다 — 막는 것은 프로그램이
      // 야간을 옮기거나 새로 만드는 것이다(2026-11-23 독립 검증: 야간을 연차로 바꿔 적용해도 띠는 "그대로"라고 했다).
      `재생성을 해도 프로그램은 야간을 옮기지 않고 새 야간도 만들지 않습니다. 야간 칸을 직접 고치면 고친 대로 바뀝니다 — 야간은 <b>야간 다시 고치기</b>에서 고치면 야간 위반만 모아 볼 수 있습니다.</span>` +
      `<button type="button" class="small" data-night="back">야간 다시 고치기</button></div>`;
  }
  return "";
}

async function confirmNightsThenFill() {
  showGenOverlay("정해 둔 칸은 두고 나머지 근무를 짜는 중입니다…", thoroughOn(), true);
  try {
    const conf = await api("/api/confirm_nights", { method: "POST" });
    ST = conf;
    ST = await api("/api/regenerate", genOpts());
    SWAP = null;
    render();
    showToast(`야간 ${conf.confirmed_night_cells}칸과 정해 둔 칸은 그대로 두고 나머지를 짰습니다 — ${ST.round}회차`);
    refreshFragile();
  } catch (e) {
    // 오류 문구는 api()가 이미 띄웠다. 확정은 됐는데 짜기가 실패했을 수 있어 지금 상태로 다시 그린다.
    try { ST = await api("/api/state", {}); render({ keepScroll: true }); } catch (_) { /* 상태도 못 받으면 그대로 둔다 */ }
  } finally {
    hideGenOverlay();
  }
}

// 결과 화면 머리줄의 '🌙 야간만 보고 근무 만들기' — 야간 단계로 들어간다. 적용 안 한 편집이 있으면 서버가 사유와 함께 거절한다(api()가 띄운다).
async function enterNightStage() {
  try {
    ST = await api("/api/night_stage", { method: "POST", body: JSON.stringify({ on: true }) });
    SWAP = null;
    render({ keepScroll: true });
    showToast("🌙 야간만 보입니다 — 칸을 정하거나 받아서 고쳐 올린 뒤 [나머지 자동 생성]을, 그만두려면 [전체 보기]를 누르세요");
  } catch (e) { /* 오류 문구는 api()가 띄웠다 */ }
}
delegateClick(document.getElementById("gridContent"), "#nightEnterBtn", () => enterNightStage());

delegateClick(document.getElementById("gridContent"), "#nightStageBar button[data-night]", async (b) => {
  const what = b.dataset.night;
  if (what === "confirm") return confirmNightsThenFill();
  try {
    ST = await api("/api/night_stage", { method: "POST", body: JSON.stringify({ on: what === "back" }) });
    render({ keepScroll: true });
  } catch (e) { /* 오류 문구는 api()가 띄웠다 */ }
});

// ---------------------------------------------------------------- 패널 탭 — 형평성 · 필수 위반 · 추가 검토 · 원티드 · 상세 자료
// 오른쪽 패널 맨 위에 다섯이 고정돼 있고(처음엔 넷 — 원티드는 같은 날 따로 뺐다), 누르면 그 내용만 나타난다(사용자 2026-11-13: "우측 맨 위로 고정, 클릭하면 짠").
// 예전에는 묶음들이 한 줄로 길게 이어져 있어 아래 것을 보려면 패널을 끝까지 내려야 했다. 숫자는 탭 단추에 늘 보이므로
// 다른 탭을 보고 있어도 필수 위반 수는 가려지지 않는다 — 그리고 필수 위반이 있는 표는 처음에 그 탭이 열려 있다.
// 안 보이는 탭의 내용도 DOM에는 그대로 있다(채울 사람 찾기·빗금 비율처럼 나중에 채워지는 칸이 id로 찾아 쓴다).
let SIDE_TAB = null;
function sideTab() {
  if (!SIDE_TAB) SIDE_TAB = (ST && ST.report && ST.report.hard_count) ? "hard" : "fair";
  return SIDE_TAB;
}
function sideTabItems() {
  const r = (ST && ST.report) || { hard_count: 0, hard: [] };
  const soft = r.hard.length - r.hard_count;
  // 형평성 — 야간 단계에서는 '야간 균등' 한 축만 본다. 칸을 고치는 동안은 "원래 → 수정 후".
  const f = ST && ST.fair;
  let fair = { label: ST && ST.night_stage ? "야간 균등" : "형평성", v: "–", cls: "", title: "형평성 점수(100점 만점, 참고용)" };
  if (f) {
    const night = !!ST.night_stage, a = night ? nightAxis(f) : null;
    const base = night ? (a && a.score != null ? Math.round(axisShown(a)) : null) : fairOneNumber(f);
    const grade = night ? (a && a.grade) : f.grade, k = grade && grade.key;
    const fe = ST.fair_edited, ae = night && fe ? nightAxis(fe) : null;
    const edited = night ? (ae && ae.score != null ? Math.round(axisShown(ae)) : null) : (fe ? fairOneNumber(fe) : null);
    if (base != null) {
      // 숫자 뒤에 작은 '점' — 옆 단추들의 수는 건수라, 단위가 없으면 이것만 점수라는 것이 안 읽힌다(사용자 2026-11-13).
      fair.v = `<b data-fair-strip="${base}">${base}</b>` + (edited != null ? `<span class="strip-arrow">→</span><b data-fair-edited="${edited}">${edited}</b>` : "") + `<small class="st-u">점</small>`;
      fair.cls = k === "good" ? "ok" : k === "low" ? "bad" : k === "mid" ? "warn" : "";
      if (night) fair.title = "야간 균등(100점 만점) — 야간 단계에서는 이 축만 봅니다";
    }
  }
  return [
    { tab: "fair", extra: " fair-strip" + (ST && ST.fair_edited ? " editing" : ""), ...fair },
    { tab: "hard", label: "필수 위반", v: String(r.hard_count), cls: r.hard_count ? "bad" : "ok", title: r.hard_count && depthText(r) ? `필수 위반 ${r.hard_count}건 — ${depthText(r)}` : "필수 위반과 인력 미달" },
    { tab: "soft", label: "추가 검토", v: String(soft), cls: soft ? "warn" : "", title: "원칙이지만 인원 사정상 못 맞출 수 있는 항목" },
    // 원티드 — 신청 중 몇 건이 반영됐나(반영/전체). '상세 자료' 안에 접혀 있던 것을 따로 뺐다(사용자 2026-11-13: "중요해") —
    // 파트장이 표를 받고 가장 먼저 답해야 하는 질문이 "내 신청 들어갔어요?"인데 탭을 열고 또 펴야 보였다.
    { tab: "wanted", label: "원티드", v: (r.requests && r.requests.total) ? `${r.requests.accepted}<span class="st-of">/${r.requests.total}</span>` : "–",
      cls: (r.requests && r.requests.total) ? (r.requests.accepted < r.requests.total ? "warn" : "ok") : "",
      title: "원티드 신청 결과 — 반영된 건수/전체 신청 건수. 누르면 미반영부터 사유와 함께 나옵니다" },
    { tab: "more", label: "상세 자료", v: "⋯", cls: "", title: "직원별 집계 · 주말 근무자 · 적용 조건 · 도움말" },
  ];
}
function sideTabsHtml() {
  const cur = sideTab();
  return sideTabItems().map(t =>
    `<button type="button" role="tab" class="side-tab ${t.cls}${t.extra || ""}${t.tab === cur ? " on" : ""}" data-tab="${t.tab}" ` +
    `aria-selected="${t.tab === cur}" title="${escAttr(t.title)}"><span class="st-l">${t.label}</span><span class="st-v">${t.v}</span></button>`).join("");
}
// '2026-09-01' → '9/1'. 그 꼴이 아니면 그대로 둔다(범위·글자 날짜).
function shortDate(d) { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(String(d || "")); return m ? `${Number(m[1])}/${Number(m[2])}` : String(d || ""); }
// pop: 사람이 눌러 바꿀 때만 '짠' 하고 나타난다 — 칸을 고칠 때마다 패널을 다시 그리는데 그때마다 튀면 정신없다.
function showSideTab(name, pop) {
  SIDE_TAB = name;
  document.querySelectorAll(".side-tab").forEach(b => {
    const on = b.dataset.tab === name;
    b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false");
  });
  sidePane.querySelectorAll(".tab-pane").forEach(p => {
    const on = p.dataset.pane === name;
    p.classList.toggle("on", on); p.classList.remove("pop");
    if (on && pop) { void p.offsetWidth; p.classList.add("pop"); }
  });
}
// 패널 맨 위 탭: 그 내용이 위에서부터 보이게 패널을 맨 위로 올린다(PC — 패널이 따로 스크롤한다).
delegateClick(sidePane, ".side-tabs .side-tab", (b) => {
  showSideTab(b.dataset.tab, true);
  if (sidePane.scrollHeight > sidePane.clientHeight + 1) sidePane.scrollTop = 0;
});
// 폰의 띠: 패널은 표 아래 멀리 있으므로 탭을 열고 그 자리로 내려간다(띠 높이만큼은 #sidePane의 scroll-margin-top이 비운다).
const resultStrip = document.getElementById("resultStrip");
function renderResultStrip() {
  if (!resultStrip) return;
  if (!ST) { resultStrip.hidden = true; resultStrip.innerHTML = ""; return; }
  resultStrip.innerHTML = sideTabsHtml();
  resultStrip.hidden = false;
}
delegateClick(resultStrip, ".side-tab", (b) => {
  showSideTab(b.dataset.tab, true);
  sidePane.scrollIntoView({ block: "start", behavior: "smooth" });
});

// 날짜별 레벨 통계 — 그 날 실제로 근무(D/E/N(NK 포함)/prn(8A 포함))에 배정된 사람들의
// 평균 레벨과, 고랩(Lv4-5)·저랩(Lv1-3) 인원수를 화면 그리드(미적용 편집 포함)에서
// 매번 다시 계산해 그리드 맨 아래 행으로 붙인다 — 잔휴·D/E/N 칸과 같은 패턴으로,
// 파트장이 칸을 수정하면 재생성 없이 즉시 갱신된다.
// prn으로 세는 근무코드 — 8A·9A·10A와 8H·9H·10H, 그 변형, 그리고 이름이 PRN인 OCS 코드(DP·EP·RP)까지 한 덩어리다
// (시작시각만 다른 같은 근무라 파트장 눈에는 하나다). 이 목록은 파이썬
// nurse_scheduler/models.py의 PRN_LIKE_SHIFTS와 **한 글자도 다르면 안 된다** —
// tests/test_pyodide_sync.py가 두 곳을 대조한다. 어긋나면 화면과 엑셀이 같은 날
// 다른 인원을 표시하게 되는데, 어느 쪽이 맞는지 사용자는 알 방법이 없다.
const PRN_FULL_CODES = ["10A", "10H", "8A", "8A(10", "8A*", "8A◎", "8H", "9A", "9H", "DP", "EP", "RP", "prn"];
// 반일 근무 — 인원 수에서 0.5명으로 센다(실제 근무가 4시간대다).
const PRN_HALF_CODES = ["8AH", "9AH", "9H*"];

const LEVEL_SHIFT_KEY = { D: "D", E: "E", N: "N", NK: "N" };
// 레벨 통계는 **사람 단위로 1명씩** 센다 — 반일도 그 사람은 그날 그 근무에 있으므로
// 고랩 유무 판정에는 온전히 들어간다. 0.5는 아래 인원 수에서만 쓴다.
for (const c of PRN_FULL_CODES.concat(PRN_HALF_CODES)) LEVEL_SHIFT_KEY[c] = "prn";

// 근무조(D/E/N)마다 따로 낸다. 예전엔 그날 근무자 전체를 섞어 평균 하나만 보여줬는데,
// 조마다 숙련도 구성이 다르므로 섞으면 **어느 조가 얇은지 안 보인다** — 평균이 3.1이어도
// 그날 E조는 전원 저연차일 수 있다. H1-5(그 조에 Lv4+ 1명)가 근무별로 걸리는 규칙이니
// 화면도 근무별이어야 파트장이 고칠 자리를 찾는다.
// prn은 레벨 줄에 따로 두지 않는다 — H1-5가 prn을 보지 않고(시간대가 짧다), 줄만 늘어난다.
function computeDailyLevelStats() {
  const generals = ST.staff.filter(s => !s.is_partjang);
  const days = [];
  for (let d = 0; d < ST.num_days; d++) {
    const byKey = { D: [], E: [], N: [] };
    let nightLeaderOn = false;
    for (const s of generals) {
      const k = LEVEL_SHIFT_KEY[ST.grid[s.id][d]];
      if (!k) continue;
      if (byKey[k]) byKey[k].push(s.level);
      if (k === "N" && s.is_night_leader) nightLeaderOn = true;
    }
    const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    days.push({
      D: avg(byKey.D), E: avg(byKey.E), N: avg(byKey.N),
      // 그 조에 Lv4+가 하나도 없으면 H1-5 위반이다 — 칸을 빨갛게 해서 바로 보이게 한다.
      // N조는 '야간리더'가 서 있어도 충족이다(검사기 H1-5와 같은 판정) — 화면과
      // 검사가 다르면 파트장이 빨간 칸을 보고 고쳤는데 위반 목록은 그대로가 된다.
      short: { D: byKey.D.length > 0 && !byKey.D.some(l => l >= 4),
               E: byKey.E.length > 0 && !byKey.E.some(l => l >= 4),
               N: byKey.N.length > 0 && !byKey.N.some(l => l >= 4)
                  && !nightLeaderOn },
      // 듀티별 [고연차(Lv4-5) 인원, 그 듀티 인원] — 'D 고연차/저연차' 줄의 "2/7"(저연차 = 인원 − 고연차). 사람 단위로 센다(반일도 1명).
      // 예전엔 그날 전체(D·E·N·prn을 섞은)의 Lv4-5·Lv1-3 인원 두 줄이었다 — "오늘 E에 고연차가 몇 명인가"가
      // 안 보여 듀티별로 쪼갰다(사용자 지적 2026-11-13). Lv1-3은 인원에서 빼면 나오므로 따로 줄을 두지 않는다.
      cnt: { D: [byKey.D.filter(l => l >= 4).length, byKey.D.length],
             E: [byKey.E.filter(l => l >= 4).length, byKey.E.length],
             N: [byKey.N.filter(l => l >= 4).length, byKey.N.length] },
    });
  }
  return days;
}

// 그리드 오른쪽 '듀티별 횟수' 열 — 이 달 표에 실제로 나온 근무 코드만, 고정 순서로.
// D·E·N은 비어 있어도 항상 앞에 둔다(그 셋이 없으면 파트장이 표를 못 알아본다).
// 안 쓰는 코드까지 전부 늘어놓으면 24열이 0으로 채워져 보려던 값이 묻힌다.
// 순서는 다운로드 엑셀(excel_export.duty_codes_present)과 같다: D·E·N·NK → 엔진 Shift 선언 순
// → 그 외(표에 모르는 코드가 있을 때)는 글자순.
// DUTY_ORDER는 엔진의 excel_export._DUTY_ORDER와 같아야 한다 — tests/test_pyodide_sync.py가 대조한다.
const DUTY_ORDER = ["D", "E", "N", "NK", "8A", "9A", "10A", "prn", "OFF", "연차", "T", "조", "경", "연1", "연2", "연3", "연4", "공", "병", "휴", "승", "S/", "TW", "군", "5A", "5AH", "5M", "6A", "7A", "7A(10", "7A(11", "7H", "8A(10", "8A*", "8AH", "8A◎", "8H", "9AH", "9H", "9H*", "10H", "11A", "11*", "13H", "1P", "1P*", "MD", "DH", "EH", "TDH", "TEH", "TH", "DP", "EP", "RD", "RE", "RP", "D◎", "E◎", "8공연", "연6", "공4", "격", "원", "포", "힐", "가", "난", "생", "근", "유", "출", "특", "결*", "조*", "경*", "R", "사", "산전", "상", "육법", "육법*", "육연", "출산"];
function dutyColumns() {
  const seen = new Set(["D", "E", "N"]);
  for (const s of ST.staff) for (const v of (ST.grid[s.id] || [])) if (v) seen.add(v);
  const out = DUTY_ORDER.filter(c => seen.has(c));
  for (const c of [...seen].sort()) if (!out.includes(c)) out.push(c);
  return out;
}
// 날짜 뒤에 붙는 계산열 수 — 듀티별 횟수 + ®·ⓡ·금월·Lv. 하단 통계 행과 B팀 행의 빈칸
// 수, 구분행의 colspan이 전부 이 값을 써야 열이 어긋나지 않는다.
// 사람별 부담 열 세 개(주말·연속·야간) — 듀티별 횟수 뒤, ®·ⓡ·금월·Lv 앞.
const BURDEN_COLS = ["주말", "연속", "야간"];
function tailStatCount() { return dutyColumns().length + BURDEN_COLS.length + 4; }
// 근무로 세는 코드 — 엔진 WORK_SHIFTS와 같은 뜻으로, 화면에서는 '휴무 계열이 아니면 근무'로 본다
// (빈칸은 휴무). 연속근무·주말 근무 횟수를 그리드에서 바로 세는 데 쓴다.
function isWorkCode(v) { return !!v && !REST_PICK.includes(v); }
// 한 사람의 부담 숫자: 주말·공휴일 근무 횟수, 이번 달 최장 연속근무(전월 말에서 이어진 것 포함),
// 야간 횟수. 칸을 고치면 다른 계산열처럼 그 자리에서 다시 센다.
function burdenOf(s, row) {
  let weekend = 0, nights = 0, run = s.carry_run || 0, maxRun = run;
  for (let d = 0; d < ST.num_days; d++) {
    const v = row[d];
    if (isWorkCode(v)) {
      if (ST.days[d].weekend) weekend++;
      run++;
      if (run > maxRun) maxRun = run;
    } else {
      run = 0;
    }
    if (v === "N" || v === "NK") nights++;
  }
  return { weekend, maxRun, nights };
}
function blankTailCells() {
  return dutyColumns().map(c => `<td class="stat-col">–</td>`).join("") +
    '<td class="stat-col">–</td>'.repeat(BURDEN_COLS.length) + '<td class="stat-col">–</td>'.repeat(4);
}
// ---------------------------------------------------------------- 범례 펼침(기억하지 않음)·수정주의근무(기기에 기억)
// 표 보기 옵션은 범례 하나만 남았다. 한나절 동안은 넷이었다(범례·빗금·집계 열 전체·그 밖 코드 줄 — 전부 기본 꺼짐).
// 사용자가 나머지 셋은 늘 켜 두고 체크를 없애라고 했다(2026-11-13) — 숨겨 두니 있는 줄 모르는 숫자가 됐다. 숨기던 코드
// (숨김 표식 col-x와 옵션 클래스·CSS)도 같이 걷어냈다. 값은 localStorage 한 칸(예전 키 그대로 — 옛 값의 다른 항목은 읽지 않는다).
// 표를 다시 짜지 않고 #gridContent의 클래스만 바꾼다 — 보기만 바뀌는 것이라 스크롤이 튀면 안 된다.
const VIEW_KEY = "ns_view_opts_v1";
function viewOpts() { try { return JSON.parse(localStorage.getItem(VIEW_KEY) || "{}") || {}; } catch (e) { return {}; } }
// 범례는 기억하지 않는다 — 열 때마다 꺼진 채로 시작한다(사용자 2026-11-16: "범례 체크 기본값은 off로"). 한 번 켠 기기는 그 뒤로
// 늘 범례가 펼쳐진 채 열려 표가 그만큼 아래로 밀렸다. 같은 화면에서 표를 다시 그릴 때(칸을 고칠 때마다)는 켠 상태가 남는다.
// 수정주의근무는 지금처럼 기기에 기억한다.
let LEGEND_ON = false;
function viewOpt(k) { return k === "legend" ? LEGEND_ON : !!viewOpts()[k]; }
function setViewOpt(k, on) {
  if (k === "legend") { LEGEND_ON = !!on; applyViewOpts(); return; }
  const o = viewOpts(); o[k] = !!on;
  try { localStorage.setItem(VIEW_KEY, JSON.stringify(o)); } catch (e) { /* 기억만 못 할 뿐 */ }
  applyViewOpts();
}
function applyViewOpts() {
  gridContent.classList.toggle("legend-on", viewOpt("legend"));
  gridContent.classList.toggle("hatch-on", viewOpt("hatch"));   // 수정주의근무(옛 '빗금') — 꺼져 있으면 무늬만 감춘다(style.css)
  // 단추의 켜짐 표시 — 표를 다시 그리지 않고 여기서 맞춘다(체크 상자가 없으니 칠해진 단추가 유일한 표시다)
  gridContent.querySelectorAll("button[data-view]").forEach(b => b.setAttribute("aria-pressed", viewOpt(b.dataset.view) ? "true" : "false"));
}
(() => { const o = viewOpts(); if ("legend" in o) { delete o.legend; try { localStorage.setItem(VIEW_KEY, JSON.stringify(o)); } catch (e) { /* 그대로 둬도 안 읽는다 */ } } })();
applyViewOpts();
delegateClick(gridContent, "button[data-view]", (b) => setViewOpt(b.dataset.view, !viewOpt(b.dataset.view)));

// ---------------------------------------------------------------- 표만 전체 화면(사용자 2026-12-18)
// "출력에서 단추 하나 만들어 줘 — 표만 전체 화면으로 보고 편집할 수 있게". 머리줄·제목·파일 줄·안내·오른쪽 패널을 감추고 표가 창을
// 다 쓴다(style.css body.table-full). 40명 × 31일 표는 1280px 창에서 오른쪽 패널(340px)을 빼면 날짜가 스무 날 남짓만 보여, 고칠 때마다
// 옆으로 밀어야 했다. 표를 다시 그리지 않고 body의 클래스만 바꾼다 — 보던 자리가 튀지 않는다.
//   · 고치는 일이 이 화면 안에서 끝나야 한다: 칸을 누르면 선택기가 뜨고(예전 그대로), 적용 단추 셋은 패널에 있어 감춰지므로
//     표 위에 한 줄(fullPendBar)로 꺼낸다 — 같은 함수(applyOnly·applyEdits·discardAll)를 부른다. 야간만 보는 화면은 그 띠가 맡는다.
//   · 단추는 단추 줄의 맨 앞, 범례 앞이다(renderGrid). 파일 받기·되올리기·위반 목록은 닫아야 보인다 — 닫는 법은 같은 단추(글자가 '✕ 전체 화면 닫기'로 바뀐다)와 Esc.
//   · 브라우저의 진짜 전체 화면(requestFullscreen)은 쓰지 않는다: 확인 창(confirm)이 뜨면 브라우저가 전체 화면을 풀어 버리고,
//     사내 포털의 iframe 안에서는 허락이 없으면 거절된다. 주소창까지 감추려면 F11 — 이 화면과 겹쳐 쓸 수 있다.
//   · 기억하지 않는다. 입력으로 돌아가거나 다른 표(문의 파일 등)를 열면 풀린다(setResultView).
let TABLE_FULL = false;
// 원래 화면의 단추는 네 귀퉁이 그림 + 강조색 채움 + 덜 둥근 네모다(사용자 2026-12-20: "이게 달라진 거야? 더 잘 보이게 임티도 하나 넣고 해" —
// 테두리만 강조색이던 것은 범례·수정주의근무 옆에서 눈에 안 띄었다. 열 가지 시안 중 "2번으로 적용": 알약들 사이에서 모양으로 갈린다).
// 그림은 글자(⛶)가 아니라 SVG다 — 그 글자는 기기 글꼴에 따라 빈 네모로 나온다. 그림을 빼거나 테두리만으로·알약으로 되돌리지 말 것.
const TABLE_FULL_ICON = '<svg class="tf-ico" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">' +
  '<path d="M1 4V1h3M8 1h3v3M11 8v3H8M4 11H1V8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function tableFullLabel() { return TABLE_FULL ? "✕ 전체 화면 닫기 (Esc)" : "전체 화면"; }
function tableFullInner() { return (TABLE_FULL ? "" : TABLE_FULL_ICON) + tableFullLabel(); }
function tableFullTitle() {
  return TABLE_FULL ? "원래 화면으로 돌아갑니다(Esc) — 파일 받기·되올리기·위반 목록은 원래 화면에 있습니다"
                    : "표만 창 가득 봅니다 — 칸을 눌러 고치는 것은 그대로 됩니다. 한 번 더 누르거나 Esc로 닫습니다(주소창까지 감추려면 F11)";
}
function tableFullBtn() {
  // 클래스는 .legend-toggle이 아니다 — 그것은 '표 위에 무엇을 얹어 보일지'(범례·수정주의근무) 둘의 이름이고, 화면 점검이 그 둘만 센다.
  return `<button type="button" class="full-toggle" id="tableFullBtn" aria-pressed="${TABLE_FULL ? "true" : "false"}" ` +
    `title="${escAttr(tableFullTitle())}">${tableFullInner()}</button>`;
}
// 표 위의 적용 줄. 고친 칸이 있을 때만 그린다 — 고칠 때마다 표를 다시 그리므로 늘 지금 개수다. 처음에는 전체 화면에서만 보였는데
// 원래 화면에서도 표 오른쪽 위에 둔다(사용자 2026-12-19 — 패널의 '수정' 탭 안에만 있으면 다른 탭을 볼 때 적용할 단추가 눈앞에 없다).
function fullPendBar() {
  const n = (ST.pending || []).length;
  if (!n || ST.night_stage) return "";
  return `<div class="full-pend" id="fullPendBar" role="group" aria-label="고친 칸 적용"><span class="fp-count">고친 칸 <b>${n}</b>개</span>` +
    `<button type="button" class="primary" data-full="only" title="다른 칸은 그대로 둡니다 — 이 수정이 만든 위반은 남아 빨강·노랑으로 보입니다">고친 칸만 바꾸기</button>` +
    `<button type="button" class="primary alt" data-full="regen" title="고친 칸은 고정하고 나머지를 전부 다시 짭니다 — 다른 사람 근무도 함께 움직입니다">위반 없게 재생성</button>` +
    `<button type="button" class="danger" data-full="discard" title="고친 칸을 모두 원래대로 돌립니다">전체 취소</button></div>`;
}
function setTableFull(on) {
  on = !!on && !!ST;
  if (on === TABLE_FULL) return;
  const pos = ST ? captureScroll() : null;
  TABLE_FULL = on;
  document.body.classList.toggle("table-full", on);
  document.documentElement.classList.toggle("table-full-root", on);   // 폰: 페이지째 스크롤을 멈추려면 html도 묶어야 한다(style.css)
  const b = document.getElementById("tableFullBtn");
  if (b) { b.setAttribute("aria-pressed", on ? "true" : "false"); b.innerHTML = tableFullInner(); b.title = tableFullTitle(); }
  if (pos) { restoreScroll(pos); if (!on) window.scrollTo(0, 0); }   // 폰: 닫으면 표 머리(맨 위)에서 다시 시작한다 — 감춰 둔 것들이 위에 돌아온다
}
delegateClick(gridContent, "#tableFullBtn", () => setTableFull(!TABLE_FULL));
delegateClick(gridContent, "#fullPendBar button[data-full]", (b) => {
  const f = { only: window.applyOnly, regen: window.applyEdits, discard: window.discardAll }[b.dataset.full];
  if (f) f();
});
// Esc로 닫는다 — 다만 Esc가 다른 것을 닫는 중이면(근무 선택기·떠 있는 창·이름 강조) 그것만 닫히고 전체 화면은 남는다.
// 떠 있는 창은 제 Esc 처리에서 먼저 닫히므로(버블링이 문서보다 앞선다) 눌린 순간의 상태를 캡처 단계에서 적어 둔다.
let fullEscBusy = false;
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") fullEscBusy = !!picker || !!document.querySelector(".modal-backdrop.show");
}, true);
document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Escape" || !TABLE_FULL || fullEscBusy || ev.defaultPrevented) return;
  setTableFull(false);
});

// 표 위 파일 작업줄 — 엑셀 수정본 되올리기 · 출력① · 출력② · 입력으로. 예전엔 오른쪽 패널 세 번째 화면쯤에 있어
// 스크롤해야 나왔다. 파일 동작은 한 곳에 둔다(GPT UI 검토 §03). 번호는 그대로다 — 출력②가 다음 달 입력②다.
// 되올리기가 맨 앞이고(사용자 2026-11-13), 월간 보고서는 실험 기능이라 여기 두지 않고 패널 '도움말 · 기타'에 둔다(같은 날 — 2026-11-25에 관리자
// 비밀번호 뒤로 갔다가 2026-12-09에 다시 누구에게나 보인다).
// 단추 높이는 옆의 제목 글자 줄에 맞춘다 — 두 줄 높이 상자가 제목보다 커서 머리줄이 표를 밀었다.
// 적용 안 한 편집이 있으면 못 받는 것은 그대로.
function fileBarHtml() {
  // 받을 수 없는 두 경우 — ① 적용 안 한 편집이 있다 ② 야간 먼저 1단계다. ②는 화면에 야간만 보이는데 파일에는 주간까지 다
  // 들어 있고(2단계에서 다시 짜일 값), 위반 숫자도 야간 것만 세는 동안이라 '필수 위반이 남았습니다' 확인도 안 뜬다 —
  // 야간 0건으로 보이는 표에서 주간 최소인력이 모자란 파일이 묻지도 않고 받아졌다(2026-11-14 화면 훑기).
  const hasPending = (ST.pending || []).length > 0, nightOnly = !!ST.night_stage;
  const dis = hasPending || nightOnly ? " disabled" : "";
  const lockWhy = nightOnly ? "야간만 보는 중이라 잠겼습니다 — '나머지 자동 생성'이나 '전체 보기' 뒤에 받을 수 있습니다"
    : "고치는 중인 칸이 있어 잠겼습니다 — '고친 칸만 바꾸기'나 '위반 없게 재생성'(또는 '전체 취소') 뒤에 받을 수 있습니다";
  // 야간만 보는 화면에서는 출력① 자리가 '야간만 받기'가 된다 — 화면에 보이는 칸(야간·정해 둔 칸·방금 고친 칸)만 든 파일이고
  // 빈칸은 '아직 안 정함'이다. 엑셀에서 고쳐 이 화면에 되올린다(사용자 2026-11-20). 다 찬 근무표가 아니므로 출력②와
  // 월간 보고서는 계속 잠근다.
  let html = `<div class="file-bar-wrap"><div class="file-bar" id="sideDownload" role="group" aria-label="되올리기 · 파일 받기">` +
    // 문서 순서: 되올리기 · 입력으로 | 출력① · 출력②. 폰 세로에서는 이 순서대로 두 줄 두 칸으로 선다 — 윗줄이 '화면으로 들이는 것·
    // 돌아가는 것', 아랫줄이 '받는 것 둘'. 가로·PC에서는 '← 입력 이동'만 맨 끝(네 번째)으로 간다(style.css의 order — 사용자 2026-11-14). 예전 순서(되올리기 · 출력① / 출력② · 입력으로)는 줄이 넘어갈 때 너비가 제각각인 단추가 섞여
    // 들쭉날쭉했다(사용자 2026-11-13: "되올리기랑 입력으로가 같이 있어야 이쁠 듯").
    // 단추마다 '언제 되는지'를 풀이에 한 줄로 적고, 잠긴 단추는 왜 잠겼는지와 무엇을 하면 풀리는지를 적는다(사용자 2026-11-21:
    // 정해진 조건에서만 되는 단추·파일은 미리 알리고, 안 되면 이유를). 길게 쓰지 않는다 — 자세한 표는 설명서에 있다.
    `<button class="file-btn up" onclick="uploadMonth()" title="${nightOnly
      ? "이 화면에서 받은 '야간만 받은 파일'만 올릴 수 있습니다 — 적은 칸만 정해지고 빈칸은 '아직 안 정함'으로 남습니다"
      : "이 달에 여기서 받은 출력①(월간근무표)을 엑셀에서 고쳐 올립니다 — 고친 칸만 바뀌고 고정됩니다. 행은 지우지 마세요. 고치는 중인 칸이 있으면 먼저 적용하거나 취소해야 합니다"}"><span class="fb-long">엑셀 수정본 </span>되올리기</button>` +
    `<button id="backToInputBtn" class="file-btn sub" title="입력 화면으로 돌아가 새로 만듭니다">← 입력 이동</button>` +
    (nightOnly
      ? `<button class="file-btn dl" id="nightDlBtn" onclick="downloadXlsxOcs()" title="화면에 보이는 칸(야간·정해 둔 칸)만 든 파일 — 빈칸은 '아직 안 정함'입니다. 엑셀에서 고쳐 이 화면에 되올릴 수 있습니다"><span class="io-tag">🌙</span>야간만 받기</button>`
      : `<button class="file-btn dl" onclick="if (confirmDownloadWithViolations()) downloadXlsxOcs()"${dis} title="${dis ? lockWhy : "이번 달 근무표 — 엑셀에서 고쳐 되올릴 수 있습니다"}"><span class="io-tag">출력①</span>월간근무표</button>`) +
    `<button class="file-btn dl" onclick="if (confirmDownloadWithViolations()) downloadStaffTable()"${dis} title="${dis ? lockWhy : "다음 달 입력②로 올리는 파일"}"><span class="io-tag">출력②</span>연간근무표</button></div>` +
    (nightOnly ? `<p class="hint file-bar-note">'야간만 받기'는 보이는 칸만 든 파일입니다(빈칸 = 아직 안 정함) — 엑셀에서 고쳐 여기에 되올릴 수 있습니다. 출력①②는 '나머지 자동 생성'(또는 '전체 보기') 뒤에 받습니다.</p>`
     : hasPending ? `<p class="hint file-bar-note">적용 안 한 편집이 있어 파일을 받을 수 없습니다 — '고친 칸만 바꾸기'나 '위반 없게 재생성' 뒤에 받을 수 있습니다.` +
       // 폰에서는 '재생성 적용'이 표 40행 아래(패널)에 있어 고친 뒤 어디로 가야 하는지 화면에 없었다 — 여기서 데려간다(style.css: 폰에서만 보인다)
       ` <button type="button" class="small note-btn goto-pending" onclick="gotoPending()">적용하러 가기 ↓</button></p>` : "") +
    // 예제 값으로 만든 표라는 말은 표가 떠 있는 동안 내내 보인다 — 받은 파일을 본인 병동 근무표로 쓰면 안 된다(사용자 2026-11-25)
    (tableFromSample ? `<p class="hint file-bar-note sample-result" id="sampleResultNote" role="status"><b>예제 값으로 만든 근무표입니다</b> — ` +
       `본인 병동 근무표가 아닙니다. '← 입력 이동'으로 돌아가 본인 파일(입력①)을 넣고 다시 만드세요.</p>` : "") +
    `<div id="nextMonthCard"></div>`;
  if (monthUploadJustApplied()) {
    // 올린 직후에만 두 갈래를 띄운다. 평소에 늘 떠 있으면 '재생성'이 눌리기 쉬운데,
    // 그건 고정 칸 말고는 표 전체를 다시 짜는 동작이라 되돌릴 수 없다.
    html += `<div class="upload-branch">
      <p class="branch-title">수정본이 반영되었습니다 — 어떻게 할까요?</p>${uploadOverwroteNote()}
      <button class="wide" onclick="downloadBothOutputs()">① 그대로 다운로드</button>
      <p class="hint">다시 계산하지 않습니다.</p>
      <button class="wide" onclick="regenerateThenDownload()">② 재생성 후 다운로드</button>
      <p class="hint">고친 칸은 두고 나머지를 다시 짭니다 — 고정하지 않은 칸은 바뀔 수 있습니다.</p>
    </div>`;
  }
  return html + `</div>`;
}

// 날짜별 인원(듀티별) — 이달 표에 나온 코드마다 한 줄. 오른쪽 '듀티별 횟수' 열과 같은 코드 목록을
// 눕힌 것이다(열 = 사람별 횟수, 줄 = 날짜별 인원). 예전엔 D·E·N·prn 네 줄뿐이라 N 줄에 NK가,
// prn 줄에 8A·9A·10A·반일이 섞여 "그날 누가 무슨 근무로 섰나"가 안 보였다(파트장 지적).
//
// 파트장은 뺀다: 최소인력이 파트장을 빼고 잡는 값이라(H1-1도 그렇게 본다) 같이 세면 파트장의 8A가
// prn으로 잡혀 못 채운 날이 채운 것처럼 보인다. 코드 목록도 파트장을 빼고 만든다 — 파트장만 쓰는
// 8A가 있으면 0만 늘어선 줄이 하나 생긴다.
//
// 최소인력 기준은 기준이 걸린 줄에만 칠한다. 빨강 = 미달(H1-1), 노랑 = 초과(H1-4, 검사기와 같은
// '기준+1 이상' — 반일 0.5 때문에 기준보다 0.5 많은 것은 초과가 아니다). 밤 줄의 초과만 빨강이다(H1-7, 필수).
//   D·E   코드 줄 그대로.
//   밤    NK가 있는 병동은 N·NK 줄은 그냥 세고, 그 아래 'N+NK' 줄에 기준. NK가 없으면 N 줄에.
//   prn   8A·9A·10A·prn·반일 코드 줄은 사람 수(반일도 1명 — 오른쪽 횟수 열과 같은 셈법),
//         그 아래 'prn 합계' 줄은 반일을 0.5명으로 세고 거기에 기준.
//   지정  '지정 인원' 줄 — 미달만(H1-6에는 상한이 없다).
// 그 아래 점선부터는 최소인력에 안 세는 코드(교육·OFF·휴가·OCS 코드)다.
//
// 출력① 엑셀 맨 아래도 같은 구성이다(excel_export.daily_duty_row_specs). 두 쪽이 다르면 화면과
// 내려받은 파일이 다른 숫자를 말한다 — tests/test_pyodide_sync.py가 같은 입력으로 대조한다.
const COUNT_KEY = { D: "D", E: "E", N: "N", NK: "N" };
const COUNT_WEIGHT = { D: 1, E: 1, N: 1, NK: 1 };
for (const c of PRN_FULL_CODES) { COUNT_KEY[c] = "prn"; COUNT_WEIGHT[c] = 1; }
for (const c of PRN_HALF_CODES) { COUNT_KEY[c] = "prn"; COUNT_WEIGHT[c] = 0.5; }
const PRN_FAMILY = PRN_FULL_CODES.concat(PRN_HALF_CODES);
// 주간 블록(H6-1)을 이루는 근무 — 엔진 DAY_WORK_SHIFTS와 같은 목록. 8A*·9H 같은 변형은 블록을 끊는다.
const DAY_BLOCK_CODES = ["D", "E", "prn", "8A", "9A", "10A"];
const isCounted = v => Object.prototype.hasOwnProperty.call(COUNT_KEY, v);

// 줄 구성 — {label, codes: Map(코드→몇 명치)|null, need: 최소인력 키|null, upper: 초과도 칠하나,
// kind: "code"|"total"|"designated"|"other"}. 순서와 조건이 엑셀과 한 벌이다.
function dailyDutyRowSpecsFor(codesSeen, anyNeed) {
  const seen = new Set(["D", "E", "N"]);
  for (const c of codesSeen) if (c) seen.add(c);
  const ordered = DUTY_ORDER.filter(c => seen.has(c))
    .concat([...seen].filter(c => !DUTY_ORDER.includes(c)).sort());
  const hasNK = seen.has("NK");
  const prnCodes = ordered.filter(c => PRN_FAMILY.includes(c));
  const one = c => new Map([[c, 1]]);
  const rows = [
    { label: "D", codes: one("D"), need: "D", upper: true, kind: "code" },
    { label: "E", codes: one("E"), need: "E", upper: true, kind: "code" },
    { label: "N", codes: one("N"), need: hasNK ? null : "N", upper: !hasNK, kind: "code" },
  ];
  if (hasNK) {
    rows.push({ label: "NK", codes: one("NK"), need: null, upper: false, kind: "code" });
    rows.push({ label: "N+NK", codes: new Map([["N", 1], ["NK", 1]]), need: "N", upper: true, kind: "total" });
  }
  for (const c of prnCodes) rows.push({ label: c, codes: one(c), need: null, upper: false, kind: "code" });
  if (prnCodes.length || anyNeed("prn")) {
    rows.push({ label: "prn 합계", codes: new Map(PRN_FAMILY.map(c => [c, COUNT_WEIGHT[c]])),
                need: "prn", upper: true, kind: "total" });
  }
  if (anyNeed("지정")) rows.push({ label: "지정 인원", codes: null, need: "지정", upper: false, kind: "designated" });
  for (const c of ordered) {
    if (["D", "E", "N", "NK"].includes(c) || PRN_FAMILY.includes(c)) continue;
    rows.push({ label: c, codes: one(c), need: null, upper: false, kind: "other" });
  }
  return rows;
}
function dailyDutyRowSpecs() {
  const seen = [];
  for (const s of ST.staff) if (!s.is_partjang) seen.push(...(ST.grid[s.id] || []));
  const anyNeed = k => (ST.days || []).some(d => d.min && (d.min[k] || 0) > 0);
  return dailyDutyRowSpecsFor(seen, anyNeed);
}
function computeDailyDutyRows(specs) {
  const people = ST.staff.filter(s => !s.is_partjang);
  return specs.map(sp => {
    const vals = [];
    for (let d = 0; d < ST.num_days; d++) {
      let n = 0;
      for (const s of people) {
        const v = (ST.grid[s.id] || [])[d];
        // 지정은 **사람 수**다 — 반일이어도 그 사람은 그날 병동에 있으므로 1명이다. 이미 위의
        // 근무 줄에 세어진 사람이라 인력을 더 쓰는 값이 아니라 "그 자리를 누가 채웠나"를 본다.
        if (sp.kind === "designated") { if (s.is_designated && isCounted(v)) n += 1; }
        else n += sp.codes.get(v) || 0;
      }
      vals.push(n);
    }
    return vals;
  });
}
function dutyRowTip(sp) {
  if (sp.label === "N+NK") return "밤 합계 — N과 NK(야간전담)를 더한 수. 최소인력 N 기준이 이 줄에 걸립니다(빨강 미달·노랑 초과).";
  if (sp.kind === "total") return "prn 계열 합계 — 8A·9A·10A·prn 등을 더한 수(반일 8AH·9AH·9H*는 0.5명). 최소인력 prn 기준이 이 줄에 걸립니다(빨강 미달·노랑 초과).";
  if (sp.kind === "designated") return "가능근무에 '지정'을 적은 사람 중 그날 D·E·N·prn 어딘가에 선 수(반일도 1명). 최소인력 '지정' 기준 — 미달만 빨강.";
  if (sp.kind === "other") return `${sp.label} — 그날 이 코드인 사람 수(파트장 제외). 최소인력에는 안 셉니다.`;
  if (sp.need) return `${sp.label} — 그날 이 코드인 사람 수(파트장 제외). 최소인력 ${sp.need} 기준이 이 줄에 걸립니다(${sp.need === "N" ? "빨강 미달·빨강 초과 — 밤은 기준보다 많이 세우지 않습니다" : "빨강 미달·노랑 초과"}).`;
  return `${sp.label} — 그날 이 코드인 사람 수(파트장 제외). 기준은 아래 ${sp.label === "N" || sp.label === "NK" ? "N+NK" : "prn 합계"} 줄.`;
}
// 그날 그 줄의 기준 판정 — 화면 색과 월간 보고가 같이 쓴다. need가 null이면 기준이 없는 줄.
function dutyNeedState(sp, d, c) {
  const min = ST.days[d] && ST.days[d].min;
  if (!sp.need || !min) return { need: null, short: false, over: false };
  const need = min[sp.need] || 0;
  // 밤(N·NK) 초과는 필수 위반(H1-7)이라 미달과 같은 빨강이다 — D·E·prn 초과는 노랑 그대로(H1-4, 추가 검토).
  const over = sp.upper && c >= need + 1;
  // 다만 2일 밤이 '1일에 밤을 시작한 사람이 이어 서서' 넘친 만큼은 줄일 수 없는 것이라 노랑이다(엔진이 센다 — report.forced_night_over,
  // constraints.forced_night_over_on_day2). 검사 목록도 그 줄을 추가 검토로 적는다 — 색과 목록이 어긋나면 안 된다.
  const forced = d === 1 && sp.need === "N" && c - need <= ((ST.report || {}).forced_night_over || 0);
  return { need, short: c < need, over, overHard: over && sp.need === "N" && !forced };
}

// 하단 통계(날짜별 인원 줄 + 듀티별 레벨 줄 여섯)의 '화면에 보이는 값' 한 벌.
// 레벨 줄의 라벨과 글자는 엑셀(excel_export._daily_level_cells · models.STAFF_TABLE_LEVEL_ROW_LABELS)과 같아야 한다.
// 줄 이름은 사용자가 정했다(2026-11-13): 'D 레벨'·'D Lv4-5'가 아니라 'D 평균'·'D 고연차/저연차'.
const LEVEL_FOOT_LABELS = ["D 평균", "D 고연차/저연차", "E 평균", "E 고연차/저연차", "N 평균", "N 고연차/저연차"];
// 숫자가 아니라 글자로 두는 이유는 레벨평균 때문이다 — 소수 한 자리로 반올림해 보여주므로
// 숫자로 비교하면 눈에는 똑같은 3.4인데 "바뀌었다"고 표시하게 된다.
function computeFootValues() {
  const specs = dailyDutyRowSpecs();
  const vals = computeDailyDutyRows(specs);
  const lv = computeDailyLevelStats();
  const out = {};
  specs.forEach((sp, i) => { out[sp.label] = vals[i].map(String); });
  for (const k of ["D", "E", "N"]) {
    out[`${k} 평균`] = lv.map(d => (d[k] === null ? "–" : d[k].toFixed(1)));
    out[`${k} 고연차/저연차`] = lv.map(d => (d.cnt[k][1] ? `${d.cnt[k][0]}/${d.cnt[k][1] - d.cnt[k][0]}` : "–"));
  }
  return out;
}

// 그 날 그 조에 Lv4+가 없는지 — 레벨 줄을 빨갛게 칠할지 판단용(H1-5).
function computeLevelShortFlags() {
  const lv = computeDailyLevelStats();
  const out = {};
  // 평균 줄과 '고연차/저연차' 줄을 같이 칠한다 — "0/7"이 빨간 것이 평균 2.1이 빨간 것보다 바로 읽힌다.
  for (const k of ["D", "E", "N"]) out[`${k} 평균`] = out[`${k} 고연차/저연차`] = lv.map(d => d.short[k]);
  return out;
}

// 그 날 그 조에 고연차가 한 명뿐인지 — '고연차/저연차' 칸을 노랗게 칠할지 판단용(사용자 2026-11-13: 위 인원 줄처럼
// 이 줄에도 빨강·노랑을 칠해 달라). 빨강(고연차 없음 = 필수 위반)보다 한 단계 약한 경고다: 규칙은 지켰지만 그 한 명이
// 빠지면 바로 위반이 된다. 밤 조에 고연차 없이 야간리더로 충족한 날('0/n'인데 빨강이 아닌 날)도 같은 노랑이다.
// 평균 줄은 칠하지 않는다 — 평균은 한 명뿐인지와 상관없는 숫자다.
function computeLevelThinFlags() {
  const lv = computeDailyLevelStats();
  const out = {};
  for (const k of ["D", "E", "N"]) out[`${k} 고연차/저연차`] = lv.map(d => d.cnt[k][1] > 0 && !d.short[k] && d.cnt[k][0] <= 1);
  return out;
}
// 'D 고연차/저연차'와 그 값 '2/7' — 앞(고연차)은 진하게, 뒤(저연차)는 흐리게 써서 어느 수가 어느 쪽인지 색으로 읽히게 한다
// (같은 색·굵기로 '2/7'만 적으니 구분이 안 됐다 — 사용자 2026-11-13). 줄 이름도 같은 색이라 범례 노릇을 한다.
function levelPairHtml(a, b) {
  return `<span class="lv-hi">${esc(a)}</span><span class="lv-sl">/</span><span class="lv-lo">${esc(b)}</span>`;
}

function renderDailyStaffCountRows(foot) {
  const specs = dailyDutyRowSpecs();
  const vals = computeDailyDutyRows(specs);
  const blankTail = blankTailCells();
  const blankHead = '<td class="stat-col">–</td><td class="stat-col">–</td>';
  let otherStarted = false;
  return specs.map((sp, i) => {
    const k = sp.label;
    const rowCls = ["level-foot-row", "duty-row", `duty-${sp.kind}`];
    if (sp.kind === "other" && !otherStarted) { rowCls.push("duty-other-first"); otherStarted = true; }
    return `<tr class="${rowCls.join(" ")}"><td class="nm" title="${escAttr(dutyRowTip(sp))}">${esc(k)}</td>${blankHead}` +
      vals[i].map((c, d) => {
        // days[d].min이 없는 옛 응답(캐시된 예전 화면 등)에서는 색만 빠지고 숫자는 나온다.
        const st = dutyNeedState(sp, d, c);
        // 미적용 편집 때문에 달라진 숫자는 바뀐 근무 칸과 같은 점선으로 묶어 준다 —
        // 깜빡임은 몇 초면 끝나므로, 반영/취소할 때까지 남는 표시가 따로 있어야
        // "내가 고쳐서 이렇게 된 숫자"를 나중에도 알아볼 수 있다. 기준 미달의 빨강은
        // 그대로 둔다(배경색과 테두리라 서로 가리지 않는다).
        const moved = BASE_FOOT && BASE_FOOT[k] && BASE_FOOT[k][d] !== foot[k][d];
        const cls = "stat-col" + (st.short || st.overHard ? " stat-short" : st.over ? " stat-over" : "") +
          (moved ? " count-changed" : "");
        const base = moved ? `\n수정 전 ${BASE_FOOT[k][d]}명 → 지금 ${c}명` : "";
        const judge = st.need === null ? ""
          : ` (기준 ${st.need}명${st.short ? " — 미달" : st.over ? " — 초과" : ""})`;
        const title = st.need === null && !moved ? ""
          : ` title="${escAttr(`${d + 1}일 ${k} ${c}명` + judge + base)}"`;
        // data-stat/data-day: 근무를 고쳤을 때 값이 달라진 칸만 찾아 깜빡이기 위한 표식.
        return `<td class="${cls}" data-stat="${escAttr(k)}" data-day="${d}"${title}>${c}</td>`;
      }).join("") + `${blankTail}</tr>`;
  }).join("");
}

function renderDailyLevelFootRows() {
  const foot = computeFootValues();
  const shortFlags = computeLevelShortFlags();
  const thinFlags = computeLevelThinFlags();
  const blankTail = blankTailCells();
  const blankHead = '<td class="stat-col">–</td><td class="stat-col">–</td>';
  // 레벨 줄(평균·고연차/저연차)도 인원 행과 똑같이 다룬다. 근무를 하나 바꾸면 그날 누가
  // 서 있는지가 바뀌므로 이 셋도 같이 움직이는데, 표시가 없으면 조용히 달라진다 —
  // 레벨 균형은 파트장이 근무를 고칠 때 실제로 보는 값이라 놓치면 안 된다.
  const rowHtml = (label) => {
    const isCnt = label.endsWith("저연차"), duty = label.slice(0, 1);
    const nameHtml = isCnt ? `${duty} ${levelPairHtml("고연차", "저연차")}` : label;
    return `<tr class="level-foot-row"><td class="nm">${nameHtml}</td>${blankHead}` +
    foot[label].map((v, d) => {
      const moved = BASE_FOOT && BASE_FOOT[label] && BASE_FOOT[label][d] !== v;
      const isShort = shortFlags[label] && shortFlags[label][d];
      const isThin = !isShort && thinFlags[label] && thinFlags[label][d];
      const pair = isCnt && v !== "–" ? v.split("/") : null;
      const tip = (isShort ? `${d + 1}일 ${duty}조에 숙련도 4 이상이 없습니다`
                   : isThin ? (pair[0] === "0" ? `${d + 1}일 ${duty}조에 고연차가 없습니다 — 야간리더로 충족(저연차 ${pair[1]}명)`
                                               : `${d + 1}일 ${duty}조 고연차가 1명뿐입니다 — 이 한 명이 빠지면 필수 위반(저연차 ${pair[1]}명)`)
                   : (pair ? `${d + 1}일 ${duty} — 고연차(숙련도 4~5) ${pair[0]}명 / 저연차(숙련도 1~3) ${pair[1]}명` : ""))
        + (moved ? `${isShort || pair ? " · " : ""}${d + 1}일 ${label} 수정 전 ${BASE_FOOT[label][d]} → 지금 ${v}` : "");
      const title = tip ? ` title="${escAttr(tip)}"` : "";
      // 빨강은 인원 줄과 같은 .stat-short다. 예전엔 여기만 클래스가 "short"였는데 그 이름의 스타일이 없어서,
      // 도움말은 "숙련도 4 이상이 없는 조는 빨개집니다"라는데 실제로는 한 번도 빨개지지 않았다(2026-11-13에 발견).
      // 노랑(.stat-thin)은 인원 줄의 '초과' 노랑과 같은 색이다 — 뜻은 다르다(고연차 1명뿐). 표 머리 설명 줄에 적혀 있다.
      return `<td class="stat-col${moved ? " count-changed" : ""}${isShort ? " stat-short" : isThin ? " stat-thin" : ""}" ` +
             `data-stat="${label}" data-day="${d}"${title}>${pair ? levelPairHtml(pair[0], pair[1]) : v}</td>`;
    }).join("") + `${blankTail}</tr>`;
  };
  // B팀 구분행과 같은 스타일로, 통계 3행 위에도 제목 행을 붙인다.
  const totalCols = 3 + ST.num_days + tailStatCount();  // 이름 + 잔휴2 + 날짜 + 계산열
  const divider = `<tr class="team-b-divider"><td colspan="${totalCols}">통계 · 날짜별 인원(파트장 제외) — 빨강 미달 · 노랑 초과 · 점선 아래는 최소인력에 안 세는 코드 · 고연차/저연차 줄은 빨강 고연차 없음 · 노랑 고연차 1명뿐(0/n 노랑 = 고연차 없이 야간리더가 맡음)</td></tr>`;
  return divider +
    renderDailyStaffCountRows(foot) +
    LEVEL_FOOT_LABELS.map(rowHtml).join("");
}

// 그리드·사이드 패널·공휴일 달력은 통째로 다시 그려지므로, 개별 요소가 아니라 바뀌지 않는
// 상위 컨테이너에 한 번만 리스너를 건다(다시 그려도 계속 동작한다).
delegateClick(document.getElementById("gridContent"), 'td[data-pick="1"]',
  (td, ev) => openPicker(ev, td.dataset.sid, Number(td.dataset.day)));
// 키보드로도 같은 자리를 연다. 클릭과 마찬가지로 상위 컨테이너에 한 번만 건다.
document.getElementById("gridContent").addEventListener("keydown", (ev) => {
  if (ev.key !== "Enter" && ev.key !== " ") return;
  const td = ev.target.closest('td[data-pick="1"]');
  if (!td) return;
  ev.preventDefault();                     // Space가 화면을 스크롤하지 않게
  openPicker(ev, td.dataset.sid, Number(td.dataset.day));
});
// 점수표의 줄을 누르면 그 시드의 표로 바꾼다. 미적용 편집은 버려지므로 먼저 묻는다 — 바꾼 표에는
// 그 편집이 뜻이 없다(다른 표의 칸이다). 고정 칸(재생성 때 잠근 것)은 그대로 적용돼 있다.
delegateClick(document.getElementById("gridPane"), "th.day-head[data-day]", (th) => openDiorama(Number(th.dataset.day)));
delegateClick(document.getElementById("gridContent"), "td.nm[data-person]", (td) => toggleHighlight(td.dataset.person));
delegateClick(document.getElementById("gridContent"), "#hlOff", () => setHighlight(null));
document.getElementById("gridContent").addEventListener("keydown", (ev) => {
  const td = ev.target.closest("td.nm[data-person]");
  // Esc는 이름 칸이나 요약 줄에 있을 때만 강조를 푼다 — 칸 고르기·창의 Esc와 겹치지 않게
  if (ev.key === "Escape" && HL_SID && (td || ev.target.closest("#hlStrip"))) { ev.preventDefault(); setHighlight(null); return; }
  if (ev.key !== "Enter" && ev.key !== " ") return;
  if (!td) return;
  ev.preventDefault();
  toggleHighlight(td.dataset.person);
});
document.getElementById("gridPane").addEventListener("keydown", (ev) => {
  if (ev.key !== "Enter" && ev.key !== " ") return;
  const th = ev.target.closest("th.day-head[data-day]");
  if (!th) return;
  ev.preventDefault();
  openDiorama(Number(th.dataset.day));
});
delegateClick(document.getElementById("sidePane"), "table.attempt-table tr[data-seed]", async (tr) => {
  const seed = Number(tr.dataset.seed);
  if (!ST || seed === ST.current_seed) return;
  if (ST.pending && ST.pending.length) {
    const kept = (ST.locked && ST.locked.length) ? `\n적용(고정)한 ${ST.locked.length}칸은 새 표에도 그대로 들어갑니다.` : "";
    if (!confirm(`시드 ${seed}의 표로 바꾸면 지금 표에서 손으로 고친 ${ST.pending.length}칸이 사라집니다.${kept}\n바꿀까요?`)) return;
  }
  showGenOverlay(`시드 ${seed}의 근무표로 바꾸는 중입니다…`);
  try {
    ST = await api("/api/select_attempt", { method: "POST", body: JSON.stringify({ seed }) });
    SWAP = null;
    render();
    showToast(`시드 ${seed}의 근무표를 보고 있습니다`);
    refreshFragile();
  } finally {
    hideGenOverlay();
  }
});
// 검증 요약의 위반 항목 → 그 칸으로. 사람이 있으면 그 사람의 그날 칸, 없으면 그날의 머리칸을 가운데로
// 끌어와 잠깐 깜빡인다(기존 flash-change 애니메이션 재사용).
function jumpToCell(sid, day) {
  const sel = sid ? `td[data-sid="${CSS.escape(sid)}"][data-day="${day}"]` : `th.day-head[data-day="${day}"]`;
  const el = document.querySelector(sel);
  if (!el) return false;
  el.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
  el.classList.remove("flash-change"); void el.offsetWidth; el.classList.add("flash-change");
  setTimeout(() => el.classList.remove("flash-change"), 3200);
  return true;
}
delegateClick(document.getElementById("sidePane"), "ul.issue-list li[data-day]", (li) => {
  jumpToCell(li.dataset.sid || "", Number(li.dataset.day));
});
// 점수표 접기/펴기 — 다시 그리지 않고 표의 class만 바꾼다(스크롤 위치가 튀지 않게).
delegateClick(document.getElementById("sidePane"), "button.attempt-more", (btn) => {
  const tbl = btn.closest(".side-sec").querySelector("table.attempt-table");
  attemptTableExpanded = !attemptTableExpanded;
  tbl.classList.toggle("expanded", attemptTableExpanded);
  btn.textContent = attemptTableExpanded ? "점수 상위 3줄만 보기" : `나머지 ${btn.dataset.n}개 시드 보기`;
});
document.getElementById("sidePane").addEventListener("keydown", (ev) => {
  if (ev.key !== "Enter" && ev.key !== " ") return;
  const tr = ev.target.closest("table.attempt-table tr[data-seed]");
  if (!tr) return;
  ev.preventDefault();
  tr.click();
});

delegateClick(document.getElementById("sidePane"), "button.undo-edit",
  (b) => undoEdit(b.dataset.sid, Number(b.dataset.day)));
delegateClick(document.getElementById("sidePane"), "button.swap-pick",
  (b) => stageSwap(b.dataset.sid, Number(b.dataset.day), b.dataset.partner));
delegateClick(document.getElementById("sidePane"), "button.swap-more",
  () => { if (SWAP) { SWAP.showAll = !SWAP.showAll; renderSide(); const sec = $("#swapSec"); if (sec) sec.scrollIntoView({ block: "nearest" }); } });
document.getElementById("sidePane").addEventListener("change", (ev) => {
  if (!ev.target.classList || !ev.target.classList.contains("swap-sort") || !SWAP) return;
  SWAP.wishFirst = ev.target.checked; renderSide();
  const sec = $("#swapSec"); if (sec) sec.scrollIntoView({ block: "nearest" });
});
delegateClick(document.getElementById("sidePane"), "button.swap-close",
  () => { SWAP = null; renderSide(); paintFragile(); paintSwapMarks(); });
delegateClick(document.getElementById("holidayCalendar"), "td[data-iso]",
  (td) => toggleHolidayDate(td.dataset.iso));

// ================================================================ 그날 병동(디오라마)
// 날짜 머리칸을 누르면 그날 누가 어느 방에 있는지 평면도로 본다 — 표의 세로줄을 읽는 것보다
// "오늘 밤에 누가 있나"가 한눈에 들어온다. 데모(네 가지 개념 II)에서 옮겨 왔고, 걷는 동작은 뺐다.
let DIO = null;   // {day}
function roomOfCode(v) {
  if (!v) return "home";
  if (v === "E") return "E";
  if (v === "N" || v === "NK") return "N";
  if (isWorkCode(v)) return "D";
  return "home";
}
function openDiorama(day) {
  DIO = { day };
  let bd = document.getElementById("dioModalBackdrop");
  if (!bd) {
    bd = document.createElement("div");
    bd.className = "modal-backdrop"; bd.id = "dioModalBackdrop";
    bd.innerHTML = '<div class="modal dio-modal" role="dialog" aria-modal="true" aria-label="그날 병동">' +
      '<div class="modal-head"><h2 id="dioTitle"></h2><div class="dio-nav"><button data-dio="prev" title="전날">◀</button><button data-dio="next" title="다음날">▶</button><button data-dio="close" title="닫기">✕</button></div></div>' +
      '<div class="modal-body dio-body"><div class="dio-rooms" id="dioRooms"></div><p class="hint dio-hint" id="dioHint"></p></div></div>';
    document.body.appendChild(bd);
    bd.addEventListener("click", (e) => { if (e.target === bd) closeDiorama(); });
    delegateClick(bd, "button[data-dio]", (b) => {
      if (b.dataset.dio === "close") closeDiorama();
      else if (DIO) { DIO.day = (DIO.day + (b.dataset.dio === "next" ? 1 : ST.num_days - 1)) % ST.num_days; drawDiorama(); }
    });
    // 사람을 누르면 창을 닫고 표에서 그 사람 줄을 강조한다(줄이 안 보이면 보이는 데까지 민다)
    delegateClick(bd, ".dio-person[data-sid]", (el) => { const sid = el.dataset.sid; closeDiorama(); setHighlight(sid, { scroll: true }); });
    bd.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeDiorama();
      if (e.key === "ArrowRight" && DIO) { DIO.day = (DIO.day + 1) % ST.num_days; drawDiorama(); }
      if (e.key === "ArrowLeft" && DIO) { DIO.day = (DIO.day + ST.num_days - 1) % ST.num_days; drawDiorama(); }
    });
  }
  bd.classList.add("show");
  drawDiorama();
  const first = bd.querySelector("button[data-dio='next']");
  if (first) first.focus();
}
function closeDiorama() {
  const bd = document.getElementById("dioModalBackdrop");
  if (bd) bd.classList.remove("show");
  DIO = null;
}
// 캔버스가 아니라 DOM으로 그린다 — 캔버스는 폰 가로·세로에서 방 네 개가 한 줄에 눌려 이름이
// 겹치고 별이 글자 위에 찍혔다(파트장 지적). DOM이면 방이 화면 폭에 맞춰 접히고, 사람 칩이
// 줄바꿈되고, 이름은 제 칸 안에서 줄임표로 끝난다. 색·별·크기는 전과 같은 뜻이다.
const DIO_ROOMS = [
  ["home", "집 · 쉼", "🏠"], ["D", "낮 D", "☀️"], ["E", "저녁 E", "🌇"], ["N", "밤 N·NK", "🌙"]];
function dioCodeColor(code, dark) {
  return code === "D" ? "#3b82f6" : code === "E" ? "#f97316" : code === "N" ? "#7c3aed" : code === "NK" ? "#db2777"
       : isWorkCode(code) ? "#16a34a" : (dark ? "#475569" : "#9ca3af");
}
function drawDiorama() {
  if (!DIO || !ST) return;
  const day = DIO.day, d = ST.days[day], min = d.min || {};
  const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const groups = { home: [], D: [], E: [], N: [] };
  for (const s of ST.staff) { if (s.is_partjang) continue; groups[roomOfCode((ST.grid[s.id] || [])[day])].push(s); }
  let html = "";
  for (const [k, label, icon] of DIO_ROOMS) {
    const need = k === "D" ? min.D : k === "E" ? min.E : k === "N" ? min.N : undefined;
    const n = groups[k].length;
    const short = need !== undefined && n < need, over = need !== undefined && n >= need + 1;
    const sub = k === "D" ? '<span class="dio-sub">prn·8A 포함</span>' : "";
    html += `<section class="dio-room dio-${k}${short ? " short" : ""}">` +
      `<header><span class="dio-icon">${icon}</span><b>${label}</b>${sub}` +
      `<span class="dio-count${short ? " bad" : over ? " over" : ""}">${need !== undefined ? `${n}<small>/${need}명</small>` : `${n}<small>명</small>`}${short ? " 미달" : ""}</span></header>` +
      `<div class="dio-people">` +
      groups[k].map(s => {
        const code = (ST.grid[s.id] || [])[day], lv = s.level || 1;
        const h = 18 + lv * 3;   // 키가 클수록 숙련도가 높다
        return `<button type="button" class="dio-person" data-sid="${escAttr(s.id)}" title="${escAttr(`${s.id} · Lv${lv} · ${shiftText(code) || "쉼"} — 누르면 표에서 이 사람 줄 강조`)}">` +
          `<span class="dio-fig" style="--h:${h}px;--c:${dioCodeColor(code, dark)}">${lv >= 4 ? '<i class="dio-star">★</i>' : ""}<span class="dio-head"></span><span class="dio-torso"></span></span>` +
          `<span class="dio-name">${esc(s.id)}</span><span class="dio-code">${esc(shiftText(code) || "")}</span></button>`;
      }).join("") +
      (n ? "" : '<span class="dio-empty">아무도 없음</span>') +
      `</div></section>`;
  }
  document.getElementById("dioRooms").innerHTML = html;
  document.getElementById("dioTitle").textContent = `${ST.month}월 ${d.n}일 (${d.dow})${d.weekend ? " · 주말·공휴일" : ""}`;
  document.getElementById("dioHint").textContent = "키가 클수록 높은 숙련도, ★는 Lv4 이상. 사람을 누르면 표에서 그 사람의 한 달이 강조됩니다. ◀ ▶ 또는 ←→로 날짜를 넘깁니다. 파트장은 뺐습니다.";
}

// ================================================================ 이름 강조(한 사람의 한 달)
// 표의 이름을 누르면 그 사람 줄에 청록 띠가 서고, 표 위에 그 사람의 한 달 요약 줄이 뜬다(사용자 결정 2026-11-25: "이름 클릭하면
// 여정 뜨는데 그거 빼고 그 사람 한 달 근무가 하이라이트되게" — 시안 넷 중 넷째, 띠 + 요약 줄). 그 전에는 '여정'이라는 창이 떴다:
// 해·달이 뜨는 그림 위를 하루씩 걷는 것이라, 한 달을 한눈에 보려는 사람에게는 표를 가리는 창이었다. 창·그림·그 코드는 걷어냈다
// (숨기지 않았다). 여정에 있던 것 중 '내 달 요약'(형평성 점수가 만든 그 사람의 한 줄)은 요약 줄로 옮겼다 — 볼 자리가 거기뿐이었다.
// 한 번 더 누르거나 요약 줄의 '강조 끄기'를 누르면 풀린다. 표를 다시 그려도(칸 수정·재생성) 남고, 그 사람이 없는 표가 되면 풀린다.
// 입력 화면으로 돌아가거나 문의 파일을 열면 푼다 — 그 뒤의 표는 다른 표다(2026-11-25 배포 전 점검: 돌아갔다 새로 만든 표에 따라왔다).
// 숫자는 화면의 표(적용 안 한 편집 포함)에서 그 자리에서 센다 — 표 끝의 듀티별 횟수·주말 열과 같은 셈이다.
let HL_SID = null;
function personStripHtml(sid) {
  const s = ST.staff.find(x => x.id === sid), row = ST.grid[sid] || [];
  const chips = dutyColumns().filter(c => c !== "OFF").map(c => [c, row.filter(v => v === c).length]).filter(([, n]) => n > 0)
    .map(([c, n]) => `<span class="hl-n"><span class="hl-chip" style="background:${CODE_COLOR[c] || "var(--code-bg)"};color:${DARK_CODES.has(c) ? "#fff" : "#1C2523"}">` +
                     `${esc(shiftText(c))}</span>${n}</span>`).join("");
  const offs = row.filter(v => v === "OFF").length, wk = s ? burdenOf(s, row).weekend : 0;
  const p = ((ST.fair || {}).persons || []).find(x => x.id === sid);
  return `<b class="hl-name">${esc(sid)}</b>` + (s ? `<span class="hl-k">${esc(s.role)} Lv${s.level}</span>` : "") + chips +
    `<span class="hl-k">쉼 ${offs}일 · 주말·공휴일 근무 ${wk}일</span>` +
    `<button type="button" class="linklike hl-off" id="hlOff" title="이름을 한 번 더 눌러도 풀립니다">강조 끄기</button>` +
    (p && p.line ? `<span class="hl-mine"><b>내 달 요약</b> ${esc(p.line)}</span>` : "");
}
// 줄의 띠와 표 위 요약 줄을 HL_SID에 맞춘다. 표를 다시 그리지 않는다(이름을 누를 때마다 40명 × 31칸을 다시 그릴 일이 아니다).
// 요약 줄이 생기거나 사라지면 표가 그 높이만큼 밀리므로, 누른 줄이 화면의 같은 자리에 남게 스크롤을 그만큼 따라 옮긴다.
function paintHighlight(opts) {
  const t = gridContent.querySelector("table.grid");
  if (!t) return;
  if (HL_SID && !(ST && ST.grid[HL_SID])) HL_SID = null;
  const names = [...t.querySelectorAll("td.nm[data-person]")];
  const td = HL_SID ? names.find(e => e.dataset.person === HL_SID) : null;
  if (!td) HL_SID = null;
  const anchor = td || t.querySelector("tr.hl-row td.nm"), y0 = anchor ? anchor.getBoundingClientRect().top : 0;
  t.querySelectorAll("tr.hl-row").forEach(r => r.classList.remove("hl-row"));
  for (const e of names) e.setAttribute("aria-pressed", e === td ? "true" : "false");
  let strip = document.getElementById("hlStrip");
  if (!td) { if (strip) strip.remove(); }
  else {
    td.parentElement.classList.add("hl-row");
    if (!strip) {
      strip = document.createElement("div");
      strip.id = "hlStrip"; strip.className = "hl-strip"; strip.setAttribute("role", "status");
      const sc = gridContent.querySelector(".grid-scroll");
      sc.parentElement.insertBefore(strip, sc);
    }
    strip.innerHTML = personStripHtml(HL_SID);
  }
  // 그날 병동 창에서 사람을 골라 온 경우: 그 이름 칸으로 포커스를 옮기고 줄을 화면 가운데로 민다. 포커스를 안 옮기면 a11y.js가 창을 닫은 뒤
  // 포커스를 연 자리(맨 위에 붙어 있는 날짜 머리칸)로 되돌리면서 표를 다시 맨 위로 끌어올려, 강조한 줄이 화면 밖에 남는다.
  if (opts && opts.scroll && td) { td.focus({ preventScroll: true }); td.parentElement.scrollIntoView({ block: "center", inline: "nearest" }); return; }
  if (!anchor || !anchor.isConnected) return;
  let d = anchor.getBoundingClientRect().top - y0;
  if (!d) return;
  const sc = anchor.closest(".grid-scroll");
  if (sc) { const s0 = sc.scrollTop; sc.scrollTop += d; d -= sc.scrollTop - s0; }
  if (d) window.scrollBy(0, d);
}
function setHighlight(sid, opts) { HL_SID = sid || null; paintHighlight(opts); }
function toggleHighlight(sid) { setHighlight(HL_SID === sid ? null : sid); }

// ================================================================ 월간 보고(파트장용)
// 확정 뒤 파트장이 받는 한 장짜리 보고서 — 화면 오른쪽 패널에 흩어진 것(검증·일별 인원·주말 명단·사람별
// 집계·부담·원티드·고정 칸·야간 분포·점수표·로그)을 한 파일에 모아 인쇄·전달할 수 있게. 숫자는 전부
// 화면과 같은 계산(burdenOf·dutyColumns·report)이라 따로 맞춰 볼 필요가 없다. 파일 하나(HTML)라 카톡으로
// 보내도 열리고, 브라우저에서 인쇄하면 PDF가 된다. 여는 자리는 패널 '상세 자료' 탭 맨 아래 '도움말 · 기타'의 '월간 보고서 받기'다(누구에게나 보인다 — 2026-12-09)
// (2026-11-13에 표 위 파일 줄로 올렸다가 같은 날 사용자가 되돌렸다 — 실험 기능이라 파일 줄에 둘 것이 아니다).
function magazineHtml() {
  const r = ST.report || {}, days = ST.days, nd = ST.num_days;
  const row = s => ST.grid[s.id] || [];
  const holCount = days.filter(d => d.weekend).length;
  const maxC = (ST.params_summary && ST.params_summary.max_consecutive_work) || 5;
  const dutyCols = dutyColumns().filter(c => c !== "OFF");   // OFF는 뒤에 따로 센다
  const people = ST.staff.filter(s => !s.is_partjang);
  const generals = people.filter(s => !s.is_nk);
  const nightPool = generals.filter(s => (s.allowed || []).includes("N"));
  const att = ST.attempt_table || [], chosen = att.find(a => a.chosen);
  const hardAll = r.hard || [], strict = hardAll.filter(v => !v.best_effort), bestEffort = hardAll.filter(v => v.best_effort);
  const lockedList = (ST.locked || []).map(k => { const [sid, d] = k.split(":"); return { sid, d: Number(d), v: (ST.grid[sid] || [])[Number(d)] }; }).sort((a, b) => a.d - b.d || a.sid.localeCompare(b.sid));
  const stats = people.map(s => {
    const rw = row(s), b = burdenOf(s, rw), cnt = {};
    for (const c of dutyCols) cnt[c] = rw.filter(v => v === c).length;
    const offCnt = rw.filter(v => v === "OFF").length, work = rw.filter(v => isWorkCode(v)).length;
    const offBefore = s.off_balance || 0, offAfter = Math.round((offBefore + holCount - offCnt) * 100) / 100;
    const pp = (r.per_person || []).find(x => x.id === s.id) || {};
    return { s, rw, b, cnt, offCnt, work, offBefore, offAfter, offOk: pp.off_ok !== false };
    });
  const mean = (arr, f) => arr.length ? arr.reduce((a, x) => a + f(x), 0) / arr.length : 0;
  const wkMean = mean(stats.filter(x => !x.s.is_nk), x => x.b.weekend);
  const td = (v, cls) => `<td${cls ? ` class="${cls}"` : ""}>${v}</td>`;
  const dayLabel = d => `${days[d].n}일(${days[d].dow})`;
  // --- 머리
  const wardLabel = ST.ward_id ? `${esc(ST.ward_id)} ` : "";
  const head = `<div class="kicker">${wardLabel}월간 근무 보고 · 파트장용</div><h1>${ST.year}년 ${ST.month}월</h1>
    <p class="lead">전체 ${ST.staff.length}명 — 일반 ${generals.length}·야간전담 ${people.length - generals.length}·파트장 ${ST.staff.length - people.length}${(ST.team_b || []).length ? `·신입(B팀) ${ST.team_b.length}` : ""}. ${ST.round ? `${ST.round}회차` : "첫 생성"}${chosen ? `, 시드 ${chosen.seed}${chosen.strategy && chosen.strategy !== "-" ? `(${chosen.strategy})` : ""} 선택(${att.length}개 시드 중)` : ""}. 보고서 작성 ${new Date().toLocaleString("ko-KR")} — 근무표를 만든 시각이 아니라 이 문서를 받은 시각.</p>`;
  const numsHtml = `<h3 class="nums-h">운영 지표</h3><div class="nums">
      <div class="num ${strict.length ? "bad" : "good"}"><b>${strict.length}</b><span>필수 위반</span></div>
      <div class="num ${bestEffort.length ? "warn" : ""}"><b>${bestEffort.length}</b><span>추가 검토(최선노력)</span></div>
      <div class="num ${r.bad_days_count ? "bad" : "good"}"><b>${r.bad_days_count || 0}</b><span>최소인력 미달 날</span></div>
      <div class="num"><b>${(r.requests && r.requests.total) ? `${r.requests.accepted}/${r.requests.total}` : "–"}</b><span>원티드 반영</span></div>
      <div class="num"><b>${lockedList.length}</b><span>손본(고정) 칸</span></div>
      <div class="num"><b>${mean(nightPool.map(s => stats.find(x => x.s === s)), x => x.b.nights).toFixed(1)}</b><span>1인 평균 밤(일반)</span></div>
      <div class="num"><b>${wkMean.toFixed(1)}</b><span>1인 평균 주말·공휴일</span></div>
      <div class="num"><b>${mean(stats.filter(x => !x.s.is_nk), x => x.offCnt).toFixed(1)}</b><span>1인 평균 OFF (허용 ${r.off_range ? `${r.off_range.lower}~${r.off_range.upper}` : "–"})</span></div>
    </div>`;
  const colors = { D: "#93c5fd", E: "#fdba74", N: "#c4b5fd", NK: "#f9a8d4", OFF: "#eeeeee", prn: "#86efac", "8A": "#d1d5db", "S/": "#99f6e4" };
  const cs = 1000 / nd, rh = Math.max(4, Math.min(8, 240 / ST.staff.length));
  const svg = `<svg viewBox="0 0 1000 ${(rh * ST.staff.length).toFixed(0)}" width="100%" style="display:block;margin:8px 0 2px">` + ST.staff.map((s, i) => row(s).map((v, d) => v ? `<rect x="${(d * cs + .5).toFixed(1)}" y="${(i * rh).toFixed(1)}" width="${(cs - 1).toFixed(1)}" height="${(rh - 1).toFixed(1)}" fill="${colors[v] || (isWorkCode(v) ? "#a3a3a3" : "#f5f5f4")}"/>` : "").join("")).join("") + "</svg>";
  // --- 0 이번 달 요약 — 첫 장에서 "지금 검토해야 하는가 → 어디를 보나 → 다음 행동"이 끝나게(10/30 GPT 검토 M01·M02).
  // 숫자의 출처는 1절(위반 목록)·2절(일별 인원)·6절(원티드)·5절(부담)과 같은 r·stats다 — 따로 세지 않는다.
  const strictDays = [...new Set(strict.filter(v => v.day).map(v => v.day))].sort((a, b) => a - b);
  const shortDays = (r.daily || []).filter(x => x.ok === false).map(x => x.day).filter(Boolean);
  const reqTot = (r.requests && r.requests.total) || 0, reqAcc = (r.requests && r.requests.accepted) || 0;
  const ACTION = { "H1-1": "최소인력 미달 — 2절 일별 인원에서 그날 그 근무의 칸을 채우거나 기준을 확인", "H1-7": "밤 인원이 기준보다 많음 — 그날 야간 한 명을 다른 날로 옮기거나 빼기(밤은 기준보다 많이 세우지 않습니다)", "H1-5": "조에 숙련도 4 이상이 없음 — 그날 Lv4+(밤은 야간리더)를 배치하거나 생성 전 하한 안내 확인",
    "H1-6": "지정 가능자 부족 — 그날 지정 가능자가 근무하도록 조정", "H2-4": "하루짜리 야간 — 블록(2~3일)으로 묶기", "H2-5": "야간 뒤 휴식 부족 — 블록 뒤 이틀을 비우기", "H3-1": "연속근무 초과 — 블록 사이 OFF", "H3-2": "E 다음날 D — 이음새 바꾸기", "H3-3": "쉬는 날 없이 D·E·야간 — 야간 앞을 D나 E 한 가지로", "H6-3": "E→OFF→D — 이음새 바꾸기" };
  const ruleLabel = rule => ACTION[rule] || "1절의 내용대로 그 칸을 확인";
  const grouped = [];
  for (const v of strict) {
    const k = `${v.day}|${v.rule}`; let g = grouped.find(x => x.k === k);
    if (!g) grouped.push(g = { k, day: v.day, rule: v.rule, n: 0, who: [] });
    g.n++; if (v.staff_id && !g.who.includes(v.staff_id)) g.who.push(v.staff_id);
  }
  grouped.sort((a, b) => (a.day || 0) - (b.day || 0) || a.rule.localeCompare(b.rule));
  const actRows = grouped.slice(0, 8).map(g => `<tr><td class="w">${g.day ? `${g.day}일` : "월 전체"} · ${esc(g.rule)}${g.n > 1 ? ` ×${g.n}` : ""}</td><td class="a">${esc(ruleLabel(g.rule))}${g.who.length ? ` <span class="sub">(${g.who.slice(0, 3).map(esc).join(", ")}${g.who.length > 3 ? ` 외 ${g.who.length - 3}` : ""})</span>` : ""}</td></tr>`).join("");
  const histBars = (vals, label) => { const c = {}; for (const v of vals) c[v] = (c[v] || 0) + 1; const keys = Object.keys(c).map(Number).sort((a, b) => a - b); const mx = Math.max(1, ...keys.map(k => c[k]));
    return keys.length ? `<div class="dist"><b>${label}</b> <span class="sub">(${vals.length}명)</span>${keys.map(k => `<div class="row"><span class="lab">${k}회</span><div class="bar"><i style="width:${(c[k] / mx * 100).toFixed(0)}%"></i></div><span class="n">${c[k]}명</span></div>`).join("")}</div>` : ""; };
  const nightVals = nightPool.map(s => stats.find(x => x.s === s).b.nights), wkVals = generals.map(s => stats.find(x => x.s === s).b.weekend);
  const statusCls = strict.length ? "bad" : bestEffort.length ? "warn" : "ok";
  const statusTag = strict.length ? "확인 필요" : bestEffort.length ? "추가 검토" : "이상 없음";
  const statusTitle = strict.length ? `확정 전, ${strictDays.length ? `${strictDays.length}일 ` : ""}${strict.length}건을 먼저 확인하세요.`
    : bestEffort.length ? `필수 위반은 없고 추가 검토 ${bestEffort.length}건만 남았습니다.` : "검사 범위 안에서 위반이 없습니다.";
  const statusSub = strict.length ? grouped.slice(0, 3).map(g => `${g.day ? `${g.day}일 ` : ""}${g.rule}${g.n > 1 ? `×${g.n}` : ""}`).join(" · ") + (grouped.length > 3 ? ` 외 ${grouped.length - 3}` : "")
    : "'이상 없음'은 이 앱에 설정된 규칙 검사의 결과이고, 최종 검토는 파트장이 합니다.";
  const sec0 = `<h2 id="s0">0. 이번 달 요약</h2><div class="brief">
    <div class="status ${statusCls}"><span class="tag">${statusTag}</span><div><b class="t">${statusTitle}</b><span class="sub">${esc(statusSub)}</span></div></div>
    <div class="kp">
      <div><b class="${strict.length ? "bad" : "good"}">${strict.length}<span> 건</span></b><span>필수 검토</span><small>${strictDays.length ? `영향 날짜 ${strictDays.length}일` : "영향 날짜 없음"}</small></div>
      <div><b class="${shortDays.length ? "bad" : "good"}">${shortDays.length}<span> 일</span></b><span>최소인력 미달</span><small>${shortDays.length ? shortDays.slice(0, 4).map(d => `${d}일`).join("·") + (shortDays.length > 4 ? " 외" : "") : "모든 날 충족"}</small></div>
      <div><b>${reqTot ? Math.round(reqAcc / reqTot * 100) : "–"}<span>${reqTot ? " %" : ""}</span></b><span>원티드 반영</span><small>${reqTot ? `${reqAcc} / ${reqTot}건 · 미반영 ${reqTot - reqAcc}건` : "신청 없음"}</small></div>
      <div><b class="${bestEffort.length ? "warn" : "good"}">${bestEffort.length}<span> 건</span></b><span>추가 검토</span><small>${bestEffort.length ? [...new Set(bestEffort.map(v => v.rule))].slice(0, 3).join("·") : "없음"}</small></div>
    </div>
    <div class="two"><div><h3>지금 확인할 항목</h3>${actRows ? `<table class="act">${actRows}</table>${grouped.length > 8 ? `<p class="sub">외 ${grouped.length - 8}건 — 1절 전체 목록</p>` : ""}` : `<p class="sub">필수 항목 없음.${bestEffort.length ? " 추가 검토는 1절 노란 표." : ""}</p>`}<p class="sub">판정은 현재 규칙 검사 결과입니다. 최종 검토는 파트장이 합니다.</p></div>
    <div><h3>부담 분포</h3>${histBars(nightVals, "야간 횟수")}${histBars(wkVals, "주말·공휴일 근무")}<p class="sub">파트장·야간전담 제외. 가능근무·전입 조건이 다른 사람은 5절에서 집단별로.</p></div></div>
    <div class="one">원티드 ${reqTot ? `${reqTot}건 중 ${reqAcc}건을 반영했습니다` : "신청이 없었습니다"}. ${strict.length ? `필수 ${strict.length}건(${strictDays.length}일)을 확인한 뒤 결과를 다시 보세요.` : bestEffort.length ? `필수 위반 없이 추가 검토 ${bestEffort.length}건만 남았습니다.` : "필수·추가 검토 모두 없습니다."}
      <span class="sub">전월 비교: ${(ST.prev_burden && Object.keys(ST.prev_burden).length) ? "입력② 이력 기준(5절)" : "자료 없음"} · 검토자: 미기록 · 기준: 화면 연월·근무인력 설정, ${ST.round ? `${ST.round}회차` : "첫 생성"}</span></div>
  </div>${numsHtml}${svg}<p class="sub">표 한눈에 — 파랑 D, 주황 E, 보라 N, 분홍 NK, 초록 prn, 흰 OFF. 위에서부터 명단 순.</p>`;
  // --- 1 확인할 것
  const vRow = v => `<tr>${td(v.day ? `${v.day}일` : "")}${td(esc(v.rule))}${td(esc(v.staff_id || ""))}${td(esc(v.message))}</tr>`;
  const sec1 = `<h2>1. 확인할 것</h2>
    ${strict.length ? `<p class="bad">필수 위반 ${strict.length}건 — 이대로 확정하면 그날 병동이 규칙대로 돌아가지 않는다.</p><table class="t"><tr><th>날</th><th>규칙</th><th>사람</th><th>내용</th></tr>${strict.map(vRow).join("")}</table>` : `<p class="good">필수 위반 없음.</p>`}
    ${bestEffort.length ? `<p>추가 검토 ${bestEffort.length}건 — 최선노력 규칙(${BEST_EFFORT_NAMES}). 원칙이지만 인원 사정상 못 맞출 수 있는 항목. 조의 숙련도(H1-5)는 여기 아니라 위 필수에 든다.</p><table class="t small"><tr><th>날</th><th>규칙</th><th>사람</th><th>내용</th></tr>${bestEffort.map(vRow).join("")}</table>` : ""}
    ${(r.soft || []).length ? `<p class="sub">권장 사항 ${r.soft.length}건은 생략(화면 결과창 참고).</p>` : ""}`;
  // --- 2 일별 인원 — 화면 맨 아래 '날짜별 인원' 줄과 같은 구성(dailyDutyRowSpecs)·같은 판정(dutyNeedState).
  // 예전엔 D·E·N·prn 합계 넷에 Lv4+를 "1·3·2"처럼 한 칸에 붙여 적어서, 근무 코드별 인원이 아니라
  // 그날의 레벨 구성이 적힌 것처럼 읽혔다(파트장 지적). 코드마다 한 줄, Lv4+는 조마다 한 줄로 푼다.
  const specs = dailyDutyRowSpecs(), dutyVals = computeDailyDutyRows(specs);
  const dayHead = `<tr><th></th>${days.map(d => `<th class="${d.weekend ? "we" : ""}">${d.n}<br>${d.dow}</th>`).join("")}</tr>`;
  let otherSeen = false;
  const dutyRowsHtml = specs.map((sp, i) => {
    const sep = sp.kind === "other" && !otherSeen; if (sp.kind === "other") otherSeen = true;
    const cls = [sp.kind === "other" ? "other" : "", sp.kind === "total" || sp.kind === "designated" ? "tot" : "", sep ? "sep" : ""].filter(Boolean).join(" ");
    return `<tr${cls ? ` class="${cls}"` : ""}><th>${esc(sp.label)}</th>${dutyVals[i].map((c, d) => {
      const stt = dutyNeedState(sp, d, c), we = days[d].weekend ? "we " : "";
      if (stt.need === null) return `<td class="${we}">${c ? c : ""}</td>`;
      return `<td class="${we}${stt.short ? "bad" : stt.over ? "over" : ""}">${c}<span class="sub">/${stt.need}</span></td>`;
    }).join("")}</tr>`;
  }).join("");
  const lvFlags = computeDailyLevelStats();
  const lvRow = (k, name) => `<tr class="lv${k === "D" ? " lv1" : ""}"><th>Lv4+ ${name}</th>${days.map((d, i) => {
    const n = people.filter(s => s.level >= 4 && (row(s)[i] === k || (k === "N" && row(s)[i] === "NK"))).length;
    return `<td class="${d.weekend ? "we " : ""}${lvFlags[i].short[k] ? "bad" : ""}">${n}</td>`;
  }).join("")}</tr>`;
  const sec2 = `<h2>2. 날짜별 근무인력 — 듀티별</h2><table class="t tiny">${dayHead}${dutyRowsHtml}
    ${lvRow("D", "D조")}${lvRow("E", "E조")}${lvRow("N", "N조")}</table>
    <p class="sub">코드마다 그날 그 코드인 사람 수(파트장 제외). "인원/기준"이 적힌 줄에 최소인력이 걸린다 — 빨강 미달, 노랑 초과.
    밤은 N+NK 줄(야간전담이 없으면 N 줄), prn은 prn 합계 줄(반일 0.5명). 점선 아래는 최소인력에 안 세는 코드.
    마지막 세 줄은 그날 그 조에 선 Lv4 이상 수 — 빨강이면 그 조에 고연차가 없다(H1-5, 밤은 야간리더가 서면 충족).</p>`;
  // --- 3 주말·공휴일 근무자
  const weRows = days.map((d, i) => ({ d, i })).filter(x => x.d.weekend).map(({ d, i }) => { const who = k => people.filter(s => row(s)[i] === k || (k === "N" && row(s)[i] === "NK")).map(s => esc(s.id)).join(", "); return `<tr>${td(dayLabel(i))}${td(who("D"))}${td(who("E"))}${td(who("N"))}</tr>`; }).join("");
  const sec3 = weRows ? `<h2>3. 주말·공휴일 근무자</h2><table class="t small"><tr><th>날</th><th>D</th><th>E</th><th>N·NK</th></tr>${weRows}</table>` : "";
  // --- 4 사람별 집계
  const sec4 = `<h2>4. 사람별 집계</h2><table class="t small"><tr><th>이름</th><th>직급·Lv</th>${dutyCols.map(c => `<th>${esc(c)}</th>`).join("")}<th>근무</th><th>OFF</th><th>잔휴 전월→이후</th><th>주말</th><th>최장 연속</th><th>야간/목표</th></tr>
    ${stats.map(x => `<tr${x.s.is_nk ? ' class="nk"' : ""}><td>${esc(x.s.id)}${x.s.is_designated ? " <i>지</i>" : ""}${x.s.is_night_leader ? " <i>밤</i>" : ""}</td>${td(`${esc(x.s.role)} Lv${x.s.level}`)}${dutyCols.map(c => td(x.cnt[c] || "")).join("")}${td(x.work)}${td(x.offCnt, x.offOk ? "" : "warn")}${td(`${x.offBefore} → ${x.offAfter}`)}${td(x.b.weekend, Math.abs(x.b.weekend - wkMean) >= 2 && !x.s.is_nk ? "warn" : "")}${td(x.b.maxRun, x.b.maxRun > maxC ? "bad" : "")}${td(x.s.night_target != null ? `${x.b.nights}/${x.s.night_target}` : x.b.nights, x.s.night_target != null && x.b.nights !== x.s.night_target ? "warn" : "")}</tr>`).join("")}</table>
    <p class="sub">노랑 = 평균과 2일 이상 차이(주말), OFF 수가 기준 범위 밖, 야간 목표와 다름. 빨강 = 연속근무 ${maxC}일 초과. 잔휴는 전월 잔휴 + 이달 휴일수 − OFF.</p>`;
  // --- 5 부담 요약
  const wkTop = stats.filter(x => !x.s.is_nk && x.b.weekend - wkMean >= 2).sort((a, b) => b.b.weekend - a.b.weekend);
  const wkLow = stats.filter(x => !x.s.is_nk && wkMean - x.b.weekend >= 2).sort((a, b) => a.b.weekend - b.b.weekend);
  const nightOff = stats.filter(x => x.s.night_target != null && x.b.nights !== x.s.night_target);
  const runOver = stats.filter(x => x.b.maxRun > maxC);
  const seniors = people.filter(s => s.level >= 4), soleCnt = {};
  for (const s of seniors) soleCnt[s.id] = 0;
  for (let d = 0; d < nd; d++) for (const codes of [["D"], ["E"], ["N", "NK"]]) { const hi = seniors.filter(s => codes.includes(row(s)[d])); if (hi.length === 1) soleCnt[hi[0].id]++; }
  const soleMean = seniors.length ? Object.values(soleCnt).reduce((a, b) => a + b, 0) / seniors.length : 0;
  const soleTop = seniors.filter(s => soleCnt[s.id] - soleMean >= 2).sort((a, b) => soleCnt[b.id] - soleCnt[a.id]);
  const li = [];
  if (wkTop.length) li.push(`<li>주말·공휴일 근무 많음(평균 ${wkMean.toFixed(1)}일): ${wkTop.map(x => `<b>${esc(x.s.id)}</b> ${x.b.weekend}일`).join(", ")}</li>`);
  if (wkLow.length) li.push(`<li>주말·공휴일 근무 적음: ${wkLow.map(x => `<b>${esc(x.s.id)}</b> ${x.b.weekend}일`).join(", ")}</li>`);
  if (nightOff.length) li.push(`<li>야간이 목표와 다름: ${nightOff.map(x => `<b>${esc(x.s.id)}</b> ${x.b.nights}/${x.s.night_target}`).join(", ")}</li>`);
  if (runOver.length) li.push(`<li>연속근무 ${maxC}일 초과: ${runOver.map(x => `<b>${esc(x.s.id)}</b> ${x.b.maxRun}일`).join(", ")}</li>`);
  if (soleTop.length) li.push(`<li>혼자 Lv4+인 조에 많이 섬(고연차 평균 ${soleMean.toFixed(1)}회): ${soleTop.map(s => `<b>${esc(s.id)}</b> ${soleCnt[s.id]}회`).join(", ")}</li>`);
  const prev = ST.prev_burden || {}, prevMonth = Object.values(prev)[0] && Object.values(prev)[0].month;
  const wkUp = stats.filter(x => prev[x.s.id] && x.b.weekend - prev[x.s.id].weekend >= 2), nightUp = stats.filter(x => prev[x.s.id] && x.b.nights - prev[x.s.id].nights >= 2);
  if (wkUp.length) li.push(`<li>지난달(${esc(prevMonth)})보다 주말이 2일 이상 는 사람: ${wkUp.map(x => `<b>${esc(x.s.id)}</b> ${prev[x.s.id].weekend}→${x.b.weekend}`).join(", ")}</li>`);
  if (nightUp.length) li.push(`<li>지난달보다 야간이 2회 이상 는 사람: ${nightUp.map(x => `<b>${esc(x.s.id)}</b> ${prev[x.s.id].nights}→${x.b.nights}`).join(", ")}</li>`);
  const sec5 = `<h2>5. 부담 요약</h2>${li.length ? `<ul>${li.join("")}</ul>` : "<p class='good'>주말·야간·연속근무 어느 쪽도 눈에 띄게 쏠린 사람이 없다.</p>"}`;
  // --- 5-1 공정성 점수 · 5-2 내 달 요약 — 숫자와 문장 모두 엔진(fairscore.py)이 만든 것(화면 '공정성 점수' 칸과 같다)
  const fr = ST.fair || {}, fax = fr.axes || [];
  const cu = fr.cumulative;
  const sec5a = fax.length ? `<h2>5-1. 형평성 점수 <span class="sub">종합 <b>${fr.total == null ? "–" : Math.round(fr.total)}</b> / 100 · ${esc(fr.grade ? fr.grade.label : "")}</span></h2><table class="t small"><tr><th>축</th><th>가중</th><th>점수</th><th>등급</th><th>근거</th></tr>${fax.map(a => `<tr>${td(esc(a.name))}${td(a.weight)}${td(`<b>${a.score == null ? "–" : Math.round(axisShown(a))}</b>`)}${td(esc(a.grade ? a.grade.label : ""), a.grade && a.grade.key === "low" ? "bad" : a.grade && a.grade.key === "mid" ? "warn" : "")}${td(esc(a.text || ""))}</tr>`).join("")}</table>` +
    (fr.fatigue_text ? `<p class="small">추가 지표 — ${esc(fr.fatigue_text)}</p>` : "") +
    (fr.change_text ? `<p class="small">변경 최소성: ${esc(fr.change_text)}</p>` : "") +
    (cu ? `<p class="small"><b>누적 형평</b> ${esc(cu.text || "")}${cu.method ? ` <span class="sub">${esc(cu.method)}</span>` : ""}</p>${(cu.items || []).length ? `<ul class="small">${cu.items.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : "<p class='sub'>누적 기준으로 쏠린 사람 없음.</p>"}` : "<p class='sub'>누적 형평은 연간근무표(입력②)를 올렸을 때만 실린다.</p>") +
    `<p class="sub">${esc(fr.weights_note || "")}</p>` : "";
  const sec5b = (fr.persons || []).length ? `<h2>5-2. 내 달 요약 — 당사자에게 보낼 한 줄</h2><ul class="mine">${fr.persons.map(p => `<li><b>${esc(p.id)}</b> ${esc(p.line)}</li>`).join("")}</ul><p class="sub">주말·D·E의 ±는 같은 조건(가능근무·휴가일수·입사일 등) 집단의 평균 대비. 피로 = 낮→밤 직결×2 + 짧은 회복(밤 뒤 하루만 쉬고 D·E)×3 + 연속 주말×1.</p>` : "";
  // --- 6 원티드
  const rq = r.requests || {}, rejected = rq.rejected || [];
  const sec6 = `<h2>6. 원티드</h2><p>신청 ${rq.total || 0}건 중 반영 ${rq.accepted || 0}건${rq.total ? ` (${Math.round((rq.accepted || 0) / rq.total * 100)}%)` : ""}.${rejected.length ? ` 반려 ${rejected.length}건:` : " 반려 없음."}</p>
    ${rejected.length ? `<table class="t small"><tr><th>사람</th><th>날짜</th><th>신청</th><th>사유</th></tr>${rejected.map(q => `<tr>${td(esc(q.staff_id))}${td(esc(q.date))}${td(esc(q.type))}${td(esc(q.reason || ""))}</tr>`).join("")}</table>` : ""}`;
  // --- 7 손본 칸
  const sec7 = `<h2>7. 손본(고정) 칸</h2>${lockedList.length ? `<p>${lockedList.length}칸 — 파트장이 바꿔 잠근 칸. 재생성해도 유지된다.</p><p class="small">${lockedList.map(x => `${esc(x.sid)} ${x.d + 1}일 <b>${esc(shiftText(x.v) || x.v || "빈칸")}</b>`).join(" · ")}</p>` : "<p>없음 — 엔진이 만든 그대로다.</p>"}`;
  // --- 8 야간
  const hist = (h, unit) => Object.keys(h || {}).sort((a, b) => a - b).map(k => `${k}${unit} ×${h[k]}`).join(", ") || "–";
  const endN = people.filter(s => row(s)[nd - 1] === "N" || row(s)[nd - 1] === "NK").map(s => { let k = nd - 1; while (k > 0 && (row(s)[k - 1] === "N" || row(s)[k - 1] === "NK")) k--; return `${esc(s.id)}(${nd - k}일째)`; });
  const sec8 = `<h2>8. 야간</h2><ul><li>블록 길이 분포: ${hist(r.night_block_hist, "일")}</li><li>블록 간격 분포: ${hist(r.night_gap_hist, "일")} (기준 7일)</li><li>월말 밤으로 끝나는 사람(다음 달 1일로 이어짐): ${endN.length ? endN.join(", ") : "없음"}</li><li>야간전담: ${people.filter(s => s.is_nk).map(s => `${esc(s.id)} ${stats.find(x => x.s === s).b.nights}회`).join(", ") || "없음"}</li></ul>`;
  // --- 9 시도 점수표
  const sec9 = att.length ? `<h2>9. 시도 점수표</h2><table class="t small"><tr><th>시드</th><th>운영필수</th><th>숙련도</th><th>공평성</th><th>전체 하드</th><th>횟수</th><th>주말</th><th>조구성</th><th>단독</th><th>미반영</th><th>표시점수</th></tr>${att.map(a => `<tr${a.chosen ? ' class="chosen"' : ""}>${td(`${a.seed}${a.chosen ? " ✓" : ""}`)}${td(a.blocking)}${td(a.h15)}${td(`<b>${a.fairness}</b>`)}${td(a.hard)}${td(a.count ?? "–")}${td(a.weekend ?? "–")}${td(a.mix ?? "–")}${td(a.sole ?? "–")}${td(a.wanted ?? "–")}${td(a.disp == null ? "–" : Math.round(a.disp))}</tr>`).join("")}</table><p class="sub">앞 열부터 견줘 다르면 뒤 열은 보지 않는다(운영 필수 → 숙련도 → 공평성 → 전체 하드). 공평성 = 2×횟수 + 주말 + 조구성 + 단독 + 미반영(낮을수록 고름) — 뒤 다섯 열이 그 구성이다.</p>` : "";
  // --- 10 처리 기록
  const logs = (r.logs || []).filter(l => /\[수리\]|\[균등\]|\[보완\]|\[H2-9\]|\[H5-2\]|\[H1-1\]|\[전입\]/.test(l)).slice(0, 25);
  const sec10 = `<h2>10. 처리 기록(발췌)</h2>${logs.length ? `<pre class="log">${logs.map(esc).join("\n")}</pre>` : "<p>수리·균등 기록 없음.</p>"}<p class="sub">전체 ${(r.logs || []).length}건은 화면 결과창 '처리 로그'에.</p>`;
  // --- 목차 — 맨 위에서 절로 바로 가는 링크. 절 제목(<h2>N. …)에 id를 붙이고, 같은 제목으로 목차를 만든다.
  const body = [sec0, sec1, sec2, sec3, sec4, sec5, sec5a, sec5b, sec6, sec7, sec8, sec9, sec10].join("")
    .replace(/<h2>(\d+)\. /g, '<h2 id="s$1">$1. ');
  const tocItems = [...body.matchAll(/<h2 id="s(\d+)">\d+\. ([^<]+)/g)].map(m => `<a href="#s${m[1]}"><b>${m[1]}</b> ${m[2].trim()}</a>`);
  // 목차는 sticky로 고정한다. sticky를 못 하는 브라우저(일부 인앱 브라우저)를 위해 스크롤로 자리를
  // 지나면 fixed로 바꾸는 보강을 둔다 — 자리표시자가 높이를 지켜 본문이 튀지 않는다.
  const toc = `<div class="toc-ph" id="tocPh"></div><nav class="toc" id="toc">${tocItems.join("")}</nav>
<script>(function(){var t=document.getElementById("toc"),ph=document.getElementById("tocPh");if(!t)return;var top0=null;
function chk(){var r=ph.getBoundingClientRect();if(top0===null){top0=t.offsetTop}var st=window.pageYOffset||document.documentElement.scrollTop;var on=st>top0;if(on&&!t.classList.contains("pinned")){ph.style.height=t.offsetHeight+"px";ph.classList.add("on");t.classList.add("pinned")}else if(!on&&t.classList.contains("pinned")){t.classList.remove("pinned");ph.classList.remove("on")}}
var sup=(window.CSS&&CSS.supports&&(CSS.supports("position","sticky")||CSS.supports("position","-webkit-sticky")));if(!sup){window.addEventListener("scroll",chk,{passive:true});chk()}})();</script>`;
  // --- 표 한눈에(모자이크)
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${wardLabel}${ST.year}년 ${ST.month}월 월간 근무 보고</title>
<style>body{margin:0;background:#f3f4f6;color:#111827;font-family:"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;font-size:14px;line-height:1.55}
.pg{max-width:1040px;margin:24px auto 60px;background:#fff;box-shadow:0 10px 40px rgba(0,0,0,.12);padding:36px 44px}
.kicker{letter-spacing:.2em;font-size:11px;color:#6b7280}h1{font-size:34px;margin:2px 0 6px}h2{font-size:16px;margin:28px 0 8px;padding-top:8px;border-top:2px solid #111827}.lead{margin:0 0 10px;color:#374151}
.nums{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}.num{border:1px solid #e5e7eb;border-radius:8px;padding:8px 10px}.num b{display:block;font-size:24px}.num span{font-size:11px;color:#6b7280}.num.bad b{color:#dc2626}.num.good b{color:#16a34a}.num.warn b{color:#ca8a04}
table.t{border-collapse:collapse;width:100%;margin:6px 0 4px}table.t th,table.t td{border:1px solid #e5e7eb;padding:4px 6px;text-align:left;vertical-align:top}table.t th{background:#f9fafb;font-weight:600}table.t.small{font-size:12px}table.t.tiny{font-size:10.5px}table.t.tiny td,table.t.tiny th{padding:3px 2px;text-align:center;white-space:nowrap}
td.bad{background:#fee2e2;color:#991b1b;font-weight:700}td.warn{background:#fef9c3}td.over{background:#fef3c7}
tr.sep th,tr.sep td{border-top:2px dashed #9ca3af}tr.tot th,tr.tot td{border-top:1.5px solid #6b7280}tr.other th{color:#6b7280;font-weight:500}tr.lv th{color:#5b21b6}tr.lv1 th,tr.lv1 td{border-top:2px solid #111827}td.we,th.we{background:#fff1f2}td.we.bad{background:#fee2e2}td.we.over{background:#fef3c7}td.we.warn{background:#fef9c3}tr.nk td{color:#6b21a8}tr.chosen td{background:#ecfdf5}
.bad{color:#dc2626;font-weight:600}.good{color:#16a34a}.sub{color:#6b7280;font-size:11px}ul.mine{padding-left:18px;font-size:12px;line-height:1.5}ul.mine li{margin:3px 0}.small{font-size:12px}i{font-style:normal;font-size:10px;color:#7c3aed;border:1px solid #c4b5fd;border-radius:3px;padding:0 3px}
ul{margin:6px 0;padding-left:18px}li{margin:3px 0}pre.log{font-size:11px;background:#f9fafb;border:1px solid #e5e7eb;padding:8px;white-space:pre-wrap;line-height:1.5}
.foot{margin-top:28px;font-size:11px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:8px}.nums-h{margin:14px 0 4px;font-size:13px;color:#374151}
.brief{border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;margin:10px 0 6px;background:#fafafa}.brief .status{display:flex;gap:10px;align-items:flex-start;margin-bottom:10px}.brief .status .tag{flex:0 0 auto;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700}.brief .status.bad .tag{background:#fee2e2;color:#991b1b}.brief .status.ok .tag{background:#dcfce7;color:#166534}.brief .status.warn .tag{background:#fef9c3;color:#854d0e}.brief .status b.t{display:block;font-size:17px}.brief .status .sub{display:block;margin-top:2px}
.brief .kp{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0}.brief .kp div{background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:8px 10px}.brief .kp b{display:block;font-size:22px}.brief .kp b.bad{color:#dc2626}.brief .kp b.good{color:#16a34a}.brief .kp b.warn{color:#ca8a04}.brief .kp span{font-size:11px;color:#6b7280}.brief .kp small{display:block;font-size:11px;color:#374151;margin-top:2px}
.brief .two{display:grid;grid-template-columns:3fr 2fr;gap:12px;margin-top:6px}.brief h3{margin:4px 0 6px;font-size:14px}.brief table.act{width:100%;border-collapse:collapse}.brief table.act td{padding:5px 6px;border-top:1px solid #eee;vertical-align:top;font-size:12.5px}.brief table.act td.w{white-space:nowrap;color:#991b1b;font-weight:600}.brief table.act td.a{color:#374151}
.brief .dist{font-size:12px}.brief .dist .row{display:grid;grid-template-columns:34px 1fr 40px;gap:6px;align-items:center;margin:3px 0}.brief .dist .bar{height:12px;background:#e5e7eb;border-radius:999px;overflow:hidden}.brief .dist .bar i{display:block;height:100%;background:#0f6e6b;border-radius:999px}.brief .dist .lab{color:#374151}.brief .dist .n{text-align:right;color:#374151}
.brief .one{margin:10px 0 0;padding:10px 12px;background:#ecfdf5;border-radius:8px;font-size:13px}.brief .one .sub{display:block;margin-top:4px}
@media (max-width:640px){.pg{padding:16px 14px;margin:0}.nums,.brief .kp{grid-template-columns:repeat(2,1fr)}.brief .two{grid-template-columns:1fr}h1{font-size:26px}table.t.tiny{font-size:10px}}
.toc{position:-webkit-sticky;position:sticky;top:0;z-index:5;background:#fff;display:flex;flex-wrap:nowrap;gap:6px;overflow-x:auto;white-space:nowrap;padding:8px 0;margin:8px 0 6px;border-bottom:1px solid #e5e7eb;scrollbar-width:thin}.toc a{flex:0 0 auto;text-decoration:none;color:#111827;background:#f3f4f6;border:1px solid #e5e7eb;border-radius:999px;padding:4px 11px;font-size:12px}.toc a b{color:#0f6e6b;margin-right:3px}.toc a:hover{border-color:#0f6e6b;color:#0f6e6b}.toc.pinned{position:fixed;left:0;right:0;padding-left:16px;padding-right:16px;box-shadow:0 2px 8px rgba(0,0,0,.08)}.toc-ph{display:none}.toc-ph.on{display:block}h2{scroll-margin-top:56px}
@media print{body{background:#fff}.pg{box-shadow:none;margin:0;max-width:none;padding:0}h2{break-after:avoid}table{break-inside:auto}tr{break-inside:avoid}.toc,.brief-print-hide{display:none}}</style></head><body><div class="pg">
${head}${toc}
${body}
<div class="foot">SMC Fair Shift · 화면과 같은 계산 — 인쇄하면 PDF로 저장할 수 있다</div></div></body></html>`;
}
// ================================================================ 문의하기(문의 파일 받기)
// 이름은 '문의하기'다 — 도움말 · 기타의 줄과 창의 제목. 창 안에서 파일을 받는 단추만 '문의 파일 받기'로 둔다(사용자 2026-11-26:
// "문의 파일 받기 말고 문의하기로 … 파란 동그라미(창 안의 단추)만 문의 파일 받기로 그대로 둬").
// 파트장이 "이거 이상해요"를 보낼 때: 이름과 내용만 적으면 지금 입력·출력·한 일(칸 수정·재생성 순서)을 앱이 zip 하나로
// 묶어 준다(bridge.api_download_voc). 앱은 아무것도 보내지 않는다 — 받은 파일을 본인이 메일에 붙여 보내고,
// 읽고 해결하는 것은 사람이 한다. 여는 길은 둘이다: 설명서(📘) 창 맨 아래 **'도움' 줄의 '문의 파일 받기'**, 그리고 출력 패널
// 맨 아래 **'도움말 · 기타'의 '문의 파일 받기'**. 입출력 화면에 크게 두었던 칸은 뺐다(사용자 결정 2026-11-11). 설명서 창은
// 입력·출력 어느 화면에서나 열리므로 생성 전에도(입력이 반려돼 표를 못 만든 경우) 받을 수 있다 — 패널 줄은 표를
// 만든 뒤에만 있어서 그 경우에는 못 쓴다. 예전에는 화면 맨 아래 'SMC Fair Shift' 글자가 그 길이었는데, 맨 아래 글자를
// 빼면서(사용자 결정 2026-11-13) 설명서 창으로 옮겼다 — 숨은 글자보다 이름이 적힌 줄이 찾기도 쉽다.
function vocClientInfo() {
  const now = new Date(), p2 = (n) => String(n).padStart(2, "0");
  const txt = (sel) => { const el = document.querySelector(sel); return el ? el.textContent.trim() : ""; };
  return {
    time_local: `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())} ${p2(now.getHours())}:${p2(now.getMinutes())}`,
    tz_offset_min: -now.getTimezoneOffset(),
    version: txt(".version-badge"), build: txt(".build-time"),
    ua: navigator.userAgent, viewport: `${window.innerWidth}×${window.innerHeight}`,
    screen: ST ? "출력" : "입력",
    gen_mode: window.__genMode || "", online: navigator.onLine,
    toasts: VOC_TOASTS.slice(), js_errors: VOC_JS_ERRORS.slice(),
    // 화면에 떠 있는 반려·오류 안내 글(업로드 칸 아래·생성 버튼 아래) — 토스트는 사라져도 이건 남아 있다
    notices: [...document.querySelectorAll(".upload-error, .gen-error, .roster-diff:not(.same)")].map(el => el.textContent.trim()).filter(Boolean).slice(0, 12),
    form: vocFormSnapshot(),
  };
}
// 입력 화면에 지금 적혀 있는 값 — 생성을 누르기 전에는 Worker가 이 값을 모른다(입력 확정은 생성 때 한다).
// "입력했는데 생성이 안 돼요"를 받으면 무엇을 적었는지가 있어야 한다. 못 읽는 칸이 있어도 문의는 만들어져야 하므로 감싼다.
function vocFormSnapshot() {
  try {
    const cfg = buildCfgFromForm();
    // opts: 생성 버튼 옆의 선택. cfg에는 없지만 결과를 바꾼다(꼼꼼히는 9회) — 이게 빠지면 관리자 모드의 입력 화면에서
    // 다시 생성했을 때 보낸 사람과 다른 표가 나온다. '야간 먼저'는 2026-11-20부터 생성 때의 선택이 아니다(결과 화면의 단추) —
    // 야간 단계에 들어간 것은 작업 기록의 /api/night_stage로 재현되므로 여기 적을 것이 없다.
    return { cfg, unreadable: minStaffErrors.slice(), opts: { thorough: thoroughOn() } };
  } catch (e) {
    return { error: String((e && e.message) || e) };
  }
}
function openVocDialog() {
  let bd = document.getElementById("vocModalBackdrop");
  if (!bd) {
    bd = document.createElement("div");
    bd.className = "modal-backdrop"; bd.id = "vocModalBackdrop";
    bd.innerHTML = '<div class="modal voc-modal" role="dialog" aria-modal="true" aria-labelledby="vocTitle">' +
      '<div class="modal-head"><h2 id="vocTitle">문의하기</h2><button data-voc="close" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body voc-body">' +
      '<label class="voc-lab" for="vocName">이름</label><input type="text" id="vocName" autocomplete="off" maxlength="40" placeholder="보내는 분 이름">' +
      '<label class="voc-lab" for="vocText">내용</label><textarea id="vocText" rows="6" placeholder="예: 12일 N이 3명이어야 하는데 2명으로 나와요"></textarea>' +
      '<p class="hint voc-note">지금 입력·근무표·고친 기록이 파일 하나(.json — 글자로 된 파일, 엑셀 없음)에 담겨 이 기기에 받아집니다 — 자동으로 보내지지 않습니다. ' +
      '<b>문의 파일을 받아서 관리자에게 그대로 전송하세요.</b></p>' +
      // 이름 가리기(2026-11-21) — 무엇이 가려지고 무엇이 안 가려지는지를 받기 전에 말한다. 못 가리는 것을 숨기면 가려진 줄 알고 보낸다.
      // 어떻게 바뀌는지 그대로 적는다(사용자 2026-11-26 "직원 이름은 익명 — 정확히 어떻게 되는지 쓰기") — bridge.py _VocAnon이 하는 대로:
      // 번호는 표의 줄 순서(맨 윗줄 001), 끝 글자는 그 사람 이름의 끝 글자다(사용자 2026-12-20: "직원001{이름끝자}" — 그 전의 가운데 두 글자
      // 표식은 엔진이 동점을 이름 순으로 가르던 때의 것이라 뺐다). 같은 사람은 파일 안 어디서나 같은 가명.
      '<p class="hint voc-note" id="vocAnonNote"><b>직원 이름은 익명입니다</b> — 표의 줄 순서대로 번호가 붙어 직원001수 · 직원002현 · 직원003우 …로 바뀌어 들어가고(끝 글자는 그 사람 이름의 끝 글자, 내용에 적은 이름 포함), 같은 사람은 파일 안 어디서나 같은 이름입니다. ' +
      '보내는 분 이름은 그대로이고, 엑셀의 다른 시트·메모에 따로 적은 이름은 가려지지 않습니다.</p>' +
      '<p class="voc-msg" id="vocMsg" role="status"></p>' +
      '<div class="voc-actions"><button class="primary" data-voc="make">문의 파일 받기</button></div>' +
      '</div></div>';
    document.body.appendChild(bd);
    bd.addEventListener("click", (e) => { if (e.target === bd) closeVocDialog(); });
    bd.addEventListener("keydown", (e) => { if (e.key === "Escape") closeVocDialog(); });
    delegateClick(bd, "button[data-voc]", (b) => { if (b.dataset.voc === "close") closeVocDialog(); else makeVocFile(); });
  }
  document.getElementById("vocMsg").textContent = "";
  bd.classList.add("show");
  document.getElementById(document.getElementById("vocName").value.trim() ? "vocText" : "vocName").focus();
}
function closeVocDialog() {
  const bd = document.getElementById("vocModalBackdrop");
  if (bd) bd.classList.remove("show");
}
async function makeVocFile() {
  const msg = document.getElementById("vocMsg");
  const name = document.getElementById("vocName").value.trim(), text = document.getElementById("vocText").value.trim();
  if (!name) { msg.textContent = "이름을 적어 주세요."; document.getElementById("vocName").focus(); return; }
  if (!text) { msg.textContent = "내용을 한 줄만 적어 주세요."; document.getElementById("vocText").focus(); return; }
  msg.textContent = "만드는 중…";
  try {
    const file = await apiDownloadVoc({ report: { name, text }, client: vocClientInfo() });
    msg.textContent = `받았습니다 — ${file} · 직원 이름은 익명(직원001수 …)으로 바꿨습니다. 이 파일을 관리자에게 그대로 전송해 주세요(메일 등).`;
  } catch (e) {
    msg.textContent = "문의 파일을 만들지 못했습니다: " + ((e && e.message) || e);
  }
}

// ================================================================ 보고서 받기(실험 기능)
// '도움말 · 기타 › 보고서 받기'(관리자 비밀번호를 통과한 뒤에만 보이는 줄) — 관리자 비밀번호로 바로 열리고(2026-12-09 — 다시 묻지 않는다. 묶음에 wrap이 없을 때만 보고서 비밀번호를 넣으면 보고서 묶음(reports.enc)을 풀어 목록을 보여 주고, 하나씩 또는 zip 하나로
// 내려 준다(사용자 2026-11-22: "실험 기능 기타 쪽에 보고서 다운로드 만들어 놓고 비번 …"). 비밀번호가 맞는지는 여기서 견주지 않는다 —
// 묶음이 그 비밀번호로 풀리는가가 곧 확인이다(platform.js openReportsBundle). 그래서 비밀번호도, 그 해시도 코드에 없다.
// 한 번 푼 목록은 탭을 닫을 때까지 메모리에만 둔다(다시 열 때 또 묻지 않게). 기기에는 아무것도 저장하지 않는다.
let REPORTS = null;
function openReportsGate() {
  let bd = document.getElementById("reportsBackdrop");
  if (!bd) {
    bd = document.createElement("div");
    bd.className = "modal-backdrop"; bd.id = "reportsBackdrop";
    bd.innerHTML = '<div class="modal voc-gate-modal reports-modal" role="dialog" aria-modal="true" aria-labelledby="reportsTitle">' +
      '<div class="modal-head"><h2 id="reportsTitle">보고서 받기</h2><button data-reports="close" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body voc-body">' +
      '<div id="reportsGate"><label class="voc-lab" for="reportsPw">비밀번호</label><input type="password" id="reportsPw" autocomplete="off">' +
      '<div class="voc-actions"><button class="primary" data-reports="open">열기</button></div></div>' +
      '<p class="voc-msg" id="reportsMsg" role="status"></p><div id="reportsList"></div>' +
      '</div></div>';
    document.body.appendChild(bd);
    const close = () => bd.classList.remove("show");
    bd.addEventListener("click", (e) => { if (e.target === bd) close(); });
    bd.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
      if (e.key === "Enter" && e.target.id === "reportsPw") { e.preventDefault(); submitReportsPw(); }
    });
    delegateClick(bd, "button[data-reports]", (b) => {
      if (b.dataset.reports === "close") close();
      else if (b.dataset.reports === "open") submitReportsPw();
      else if (b.dataset.reports === "zip" && REPORTS) downloadReportsZip(REPORTS, "SMC_FairShift_보고서.zip");
    });
    delegateClick(bd, "button[data-report]", (b) => { const f = REPORTS && REPORTS[+b.dataset.report]; if (f) downloadText(f.html, f.name); });
  }
  bd.classList.add("show");
  renderReports("");
  if (REPORTS) return;
  // 관리자 비밀번호를 통과한 화면이면 그 비밀번호로 연다 — 또 묻지 않는다(사용자 2026-12-09). 묶음이 그렇게 구워져 있지 않으면
  // (wrap 없음) 비밀번호 칸이 그대로 남는다.
  if (ADMIN_PW != null) {
    document.getElementById("reportsGate").style.display = "none";
    renderReportsMsg("여는 중…");
    openReportsBundle(null, ADMIN_PW).then((files) => {
      if (files) { REPORTS = files; renderReports(`보고서 ${REPORTS.length}종 — 받은 HTML 파일은 브라우저에서 열립니다.`); }
      else { renderReports("보고서 비밀번호를 넣어 주세요."); document.getElementById("reportsPw").focus(); }
    }).catch((e) => { renderReports((e && e.message) || "보고서를 열지 못했습니다."); });
    return;
  }
  document.getElementById("reportsPw").focus();
}
function renderReportsMsg(msg) { document.getElementById("reportsMsg").textContent = msg; }
function renderReports(msg) {
  document.getElementById("reportsGate").style.display = REPORTS ? "none" : "";
  document.getElementById("reportsMsg").textContent = msg;
  // 제목은 묶음에서 온 글자다 — esc로만 넣고, 누를 것은 번호(data-report)만 든다
  document.getElementById("reportsList").innerHTML = !REPORTS ? "" :
    `<ul class="reports-list">${REPORTS.map((f, i) => `<li><span>${esc(f.title)}</span><button type="button" class="small" data-report="${i}">받기</button></li>`).join("")}</ul>` +
    `<div class="voc-actions"><button class="primary" data-reports="zip">모두 받기(zip)</button></div>`;
}
async function submitReportsPw() {
  const pw = document.getElementById("reportsPw");
  if (!pw.value) { renderReports("비밀번호를 넣어 주세요."); pw.focus(); return; }
  renderReports("여는 중…");
  try {
    REPORTS = await openReportsBundle(pw.value);
    pw.value = "";
    renderReports(`보고서 ${REPORTS.length}종 — 받은 HTML 파일은 브라우저에서 열립니다.`);
  } catch (e) {
    pw.value = "";
    renderReports((e && e.message) || "보고서를 열지 못했습니다.");
    pw.focus();
  }
}

// ================================================================ 관리자 모드 — 문의 파일 다시 보기(숨은 길)
// 받은 문의 zip을 올리면 그 사람이 보던 화면을 다시 만든다(bridge.api_voc_load — 기록된 요청을 같은 순서로 다시 밟는다).
// 문의를 읽는 사람만 쓰는 길이라 화면에 크게 두지 않았다: 결과 화면 패널 '상세 자료' 탭 맨 아래 '도움말 · 기타'의
// **'관리자 모드'**를 누르거나, 머리줄의 버전 배지를 누르면(숨은 입구 — 2026-12-19, 입력 화면에서도) 비밀번호를 묻고,
// 맞으면 바로 파일 고르기가 뜬다. 올라가면 '관리자 모드'다 — 창 둘레에 초록 테두리가 서고, 맨 위 띠에 보낸 사람과
// 적은 내용이 보인다. 표뿐 아니라 입력 화면도 그 사람의 값으로 채운다(입력으로 돌아가도 관리자 모드는 이어진다).
// 대신 이 기기에는 아무것도 저장하지 않고(saveSettings가 건너뛴다),
// '끝내기'는 화면을 새로 고쳐 내 값으로 돌아간다.
// 비밀번호는 소스에 글자로 두지 않는다 — 소금 친 느린 해시만 둔다(2026-11-22. 그 전에는 글자 그대로 있었고, 이 파일은 공개 주소에
// 올라가므로 누구나 읽을 수 있었다. 사용자: "그 비번 잘 노출 안 되게 해줘"). 넣은 값을 같은 방법으로 돌려 견준다(platform.js pbkdf2Hex).
// 짧은 비밀번호는 해시여도 마음먹으면 찾아낸다 — 지켜야 할 것은 문의 파일 자체이고, 이것은 훑어보다 알게 되는 것을 막는 정도다.
// 바꿀 때: python tools/set_admin_password.py <새 비밀번호> 가 아래 세 줄을 찍어 준다.
const VOC_ADMIN_PW_SALT = "y8N8VBn3PvVlKTN4CLlo/w==";
const VOC_ADMIN_PW_ITER = 150000;
// 같은 키를 어떤 상태로 쳐도 받는다(사용자 요청 2026-11-11): 대문자·소문자, 그리고 한글 자판 상태로 쳤을 때 찍히는 글자.
// 비밀번호 칸은 글자가 가려져 있어 한/영·Caps Lock이 켜진 줄 모르고 "맞게 쳤는데 틀리다"가 된다. 그래서 해시가 둘이다(영문 · 한글 자판).
// NFKC로 맞추는 이유: 전각과, 자판에 따라 다르게 들어오는 한글 낱자(호환 자모·조합 자모)를 한 모양으로 본다.
const VOC_ADMIN_PW_HASHES = ["358c5c53f4b507fddd8f912326c094d236a79b85ba6b52405ee879be652384ed", "eb44994e063d1f0d89eb4c49184656d2fc63bb075b71e61a82c534e6c93352fb"];
const vocPwNorm = (value) => String(value).normalize("NFKC").replace(/\s+/g, "").toLowerCase();
async function vocPwOk(value) {
  const typed = vocPwNorm(value);
  if (typed === "") return false;
  try { return VOC_ADMIN_PW_HASHES.includes(await pbkdf2Hex(typed, VOC_ADMIN_PW_SALT, VOC_ADMIN_PW_ITER)); }
  catch (e) { return false; }
}
let VOC_VIEW = null;      // 다시 보는 중인 문의 {name, comment, time, text, replay, hadTable}
let vocGateUnlocked = false;      // 이번에 연 비밀번호 창에서 비밀번호가 맞았는가
// 이 탭에서 관리자 비밀번호를 한 번이라도 통과했는가 — '도움말 · 기타'에 '보고서 받기' 줄을 내는 조건이다(사용자 2026-11-24: 보고서 받기는
// 관리자 모드에 들어간 뒤에만 보이게). 문의 파일까지 열어야 보이게 하면 보고서만 받으려는 사람이 문의 zip을 하나 구해 와야 한다 — 그래서
// 비밀번호 통과가 기준이다. 메모리에만 둔다: 새로 고치거나 '끝내기'를 누르면 다시 숨는다.
let ADMIN_OK = false;
// 통과한 관리자 비밀번호(견주는 모양으로 맞춘 것) — 보고서 묶음을 다시 묻지 않고 여는 데만 쓴다(openReportsGate). 메모리에만 둔다.
let ADMIN_PW = null;
function openVocGate() {
  let bd = document.getElementById("vocGateBackdrop");
  if (!bd) {
    bd = document.createElement("div");
    bd.className = "modal-backdrop"; bd.id = "vocGateBackdrop";
    bd.innerHTML = '<div class="modal voc-gate-modal" role="dialog" aria-modal="true" aria-labelledby="vocGateTitle">' +
      '<div class="modal-head"><h2 id="vocGateTitle">관리자 모드</h2><button data-vocgate="close" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body voc-body">' +
      '<label class="voc-lab" for="vocGatePw">비밀번호</label><input type="password" id="vocGatePw" autocomplete="off">' +
      '<p class="voc-msg" id="vocGateMsg" role="status"></p>' +
      '<div class="voc-actions"><button class="primary" data-vocgate="ok" id="vocGateOk">확인</button>' +
      '<button data-vocgate="reports" id="vocGateReports" hidden>보고서 받기</button></div>' +
      '</div></div>';
    document.body.appendChild(bd);
    // 비밀번호가 맞으면 두 가지가 열린다 — 문의 파일 열기 · 보고서 받기(사용자 2026-12-09: "비번 치면 파일 반드시 올리게 되어 있는데
    // 비번 맞으면 문의 파일 올려서 확인 기능과 보고서 다운로드 활성화"). 예전에는 맞는 순간 파일 고르기가 바로 떴다 — 보고서만
    // 받으러 온 사람은 그 창을 취소하고 닫아야 했다. 이제 파일 고르기는 '문의 파일 열기'를 눌렀을 때만 뜬다.
    const submit = async () => {
      const pw = document.getElementById("vocGatePw");
      if (vocGateUnlocked) { pickVocFile(); return; }
      if (!(await vocPwOk(pw.value))) {
        document.getElementById("vocGateMsg").textContent = "비밀번호가 다릅니다.";
        pw.value = ""; pw.focus();
        return;
      }
      vocGateUnlocked = true;
      ADMIN_PW = vocPwNorm(pw.value);
      pw.disabled = true;
      document.getElementById("vocGateMsg").textContent = "확인됐습니다 — 받은 문의 파일(.json, 예전 것은 .zip)을 열어 그 화면을 다시 보거나, 보고서를 받을 수 있습니다.";
      if (!ADMIN_OK) { ADMIN_OK = true; if (ST && ST.report) renderSide(); }
      document.getElementById("vocGateOk").textContent = "문의 파일 열기";
      document.getElementById("vocGateReports").hidden = false;
      document.getElementById("vocGateOk").focus();
    };
    bd.addEventListener("click", (e) => { if (e.target === bd) closeVocGate(); });
    bd.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeVocGate();
      if (e.key === "Enter" && e.target.id === "vocGatePw") { e.preventDefault(); submit(); }
    });
    delegateClick(bd, "button[data-vocgate]", (b) => { if (b.dataset.vocgate === "close") closeVocGate();
      else if (b.dataset.vocgate === "reports") { closeVocGate(); openReportsGate(); }
      else submit();
    });
  }
  vocGateUnlocked = false;
  const pw = document.getElementById("vocGatePw");
  pw.disabled = false; pw.value = "";
  document.getElementById("vocGateMsg").textContent = "";
  document.getElementById("vocGateOk").textContent = "확인";
  document.getElementById("vocGateReports").hidden = true;
  bd.classList.add("show");
  pw.focus();
}
// 숨은 입구 — 머리줄의 버전 배지(v0.91)를 누르면 이 비밀번호 창이 뜬다(사용자 2026-12-19: "입구 입력화면에서 버전 v0.91 여기 클릭하면
// 관리자모드 들어가고 보고서받는 비번 물어보는 거 뜨게 … 이스터에그 같은 관리자를 위한 기능"). 관리자가 표를 만들지 않고도 입력 화면에서
// 바로 문의 파일을 열거나 보고서를 받는다. 화면에는 아무 표시도 없다 — 손가락 커서·밑줄·풀이 글도 달지 않는다: 파트장 화면에 쓸 일 없는
// 것이 보이면 "이게 왜 생겼냐"가 된다(2026-11-25에 입력 화면의 '관리자 모드' 줄을 뺀 이유). 창은 결과 화면 '도움말 · 기타 › 관리자 모드'와 같다.
document.querySelector("header .version-badge")?.addEventListener("click", () => openVocGate());
function closeVocGate() {
  const bd = document.getElementById("vocGateBackdrop");
  if (bd) bd.classList.remove("show");
  vocGateUnlocked = false;
}
function pickVocFile() {
  let inp = document.getElementById("vocLoadInput");
  if (!inp) {
    inp = document.createElement("input");
    inp.type = "file"; inp.id = "vocLoadInput"; inp.accept = ".zip,.json"; inp.className = "file-input-hidden"; inp.tabIndex = -1;
    inp.setAttribute("aria-hidden", "true");
    inp.onchange = async () => { const f = inp.files[0]; inp.value = ""; if (f) { closeVocGate(); await loadVocFile(f); } };
    document.body.appendChild(inp);
  }
  inp.click();
}
async function loadVocFile(file) {
  if (unloadGuardNeeded() && !confirm(
      "문의 파일을 열면 지금 화면의 근무표와 입력 화면 값이 그 문의의 것으로 바뀝니다.\n" +
      "이 브라우저에 저장해 둔 내 설정은 지워지지 않고, 관리자 모드를 끝내면 돌아옵니다.\n\n여시겠습니까?")) return;
  showGenOverlay("문의 파일의 화면을 다시 만드는 중입니다 — 그 사람이 생성한 횟수만큼 다시 계산합니다…");
  const hadFragile = !!FRAGILE;
  FRAGILE = null;    // 내 표를 점검하던 것은 여기서 멈춘다 — 표가 문의의 것으로 바뀐 뒤에 내 명단으로 묻지 않게(refreshFragile의 주석)
  try {
    const r = await apiUpload("/api/voc_load", file);
    HL_SID = null;   // 문의의 표는 다른 사람의 표다 — 내 표에서 강조하던 이름이 같은 이름의 남에게 옮겨 붙지 않게
    VOC_VIEW = { name: (r.report && r.report.name) || "(이름 없음)", comment: (r.report && r.report.text) || "",
                 time: (r.client && r.client.time_local) || "", build: (r.client && r.client.build) || "",
                 text: r.text || "", replay: r.replay || {}, hadTable: !!r.had_table, formNote: "" };
    window.__genMode = "voc-replay";
    // 입력 화면도 그 사람의 값으로 — 문의를 만든 순간의 입력 화면 값, 없으면(옛 문의 파일) 마지막으로 생성에 쓴 값.
    const formCfg = r.form_cfg || r.last_cfg;
    try {
      if (formCfg) applyVocForm(formCfg, !!r.staff_table_loaded, r.form_opts);
      else VOC_VIEW.formNote = "이 문의 파일에는 입력 화면 값이 없어 입력 화면은 내 값 그대로입니다.";
    } catch (e) {
      VOC_VIEW.formNote = "입력 화면 값을 채우지 못했습니다: " + ((e && e.message) || e);
    }
    const cr = (r.replay && r.replay.cfg_result) || {};
    lastConfigWarning = cr.warning || null;
    lastStaffing = cr.staffing || null;
    SWAP = null;
    if (r.state) {
      ST = r.state;
      // 패널 탭은 그 문의의 표에 맞는 기본 탭부터(필수 위반이 있으면 그 탭). 관리자 모드의 입구가 결과 화면뿐이라(2026-11-22) 내 표를
      // 보던 탭이 그대로 남았다 — 필수 위반 37건인 문의를 열었는데 '형평성' 탭이 떠 있었다(2026-11-24 문의 재현 점검).
      // ST를 바꾼 바로 뒤에 지운다: 그 앞의 입력 화면 채우기가 옛 표로 탭을 다시 정해 버린다.
      SIDE_TAB = null;
      render();
      refreshFragile();
      // 적용 안 한 편집이 있는 문의면 '편집 중' 칸의 피드백(그 편집이 만드는 위반 목록)도 채운다. 이 줄이 없으면 보낸 사람은
      // "1일 E가 1명 모자람" 같은 목록을 보고 문의했는데, 받은 사람의 화면에는 "피드백 확인 중..."만 끝없이 떠 있다
      // (2026-11-13 뒤섞인 세션 검증 — 칸을 고치면 stageEdit가 불러 주지만, 문의를 열 때는 아무도 부르지 않았다).
      refreshFeedback();
    } else {
      // 표가 없는 문의(생성 전에 받은 것) — 그 사람도 입력 화면을 보고 있었다.
      ST = null;
      gridContent.style.display = "none"; gridContent.innerHTML = ""; gridPane.classList.remove("out-on"); SIDE_TAB = null;
      if (resultStrip) { resultStrip.hidden = true; resultStrip.innerHTML = ""; }
      $("#intake").style.display = "block"; sidePane.style.display = "none";
      setResultView(false);
    }
    renderVocBar();
  } catch (e) {
    /* 반려 사유는 api()가 토스트로 이미 띄웠다 */
    if (hadFragile && ST) refreshFragile();   // 파일이 반려돼 내 표가 그대로면 멈춘 점검을 다시 시작한다
  } finally {
    hideGenOverlay();
  }
}
// 입력 화면을 문의의 값으로 채운다. cfg는 그 사람 화면의 buildCfgFromForm() 결과라, 채운 뒤 다시 읽으면 같은 값이 나와야 한다
// (그래야 관리자 모드에서 '근무표 생성'을 눌렀을 때 그 사람과 같은 표가 나온다). 내가 올려 둔 입력①②의 흔적은 걷어낸다.
function applyVocForm(cfg, staffTableLoaded_, opts) {
  tableFromSample = false;
  wantedRequestsRaw = []; wantedDropped = []; wantedSource = null; wantedActiveTag = ""; wantedYM = null;
  staffOfWanted = []; staffOfAnnual = []; prevRosterNames = []; transferredInNames = [];
  teamBOfWanted = null; teamBOfAnnual = null;      // 내 파일의 신입이 남의 문의 화면에 남지 않게 — B팀은 cfg의 것(fillForm이 기본값으로 넣는다)
  fillForm(cfg, true);                             // 병동·근무정보·근무인력·B팀·명단(cfg.staff → staffOfVoc)·신청·이월정보
  $("#f_year").value = cfg.year;
  $("#f_month").value = cfg.month;
  const p = cfg.params || {};
  formHolidays = [...(p.holidays || [])];
  formSubHolidays = [...(p.substitute_holidays || [])];
  renderHolidayCalendar();
  wantedTransferredIn = [...(cfg.wanted_transferred_in || [])];
  wantedTransferInDates = { ...(cfg.wanted_transfer_in_dates || {}) };
  wantedTransferInDatesRaw = { ...wantedTransferInDates };
  staffTableLoaded = !!staffTableLoaded_;
  // 만드는 방법 — 문의에 적혀 있을 때만(2026-11-12 이전 문의에는 없다: 그때는 내 선택 그대로 두고 띠에 알린다)
  if (opts && typeof opts === "object") {
    // 예전 문의의 opts.night_first는 읽지 않는다 — 그 선택 칸이 없어졌고(2026-11-20), 야간 단계는 작업 기록이 재현한다.
    const chk = $("#thoroughChk");
    if (chk) chk.checked = !!opts.thorough;
  } else if (VOC_VIEW) {
    VOC_VIEW.formNote = "이 문의 파일에는 '꼼꼼히 만들기' 선택이 적혀 있지 않아 그것은 내 선택 그대로입니다.";
  }
  for (const id of ["wantedStatus", "staffTableStatus"]) { const el = $("#" + id); if (el) { clearUploadError(el); el.textContent = ""; } }
  $("#wantedStatus").textContent = `관리자 모드 — 문의 파일의 명단 ${formStaff.length}명 · 신청 ${formRequests.length}건이 들어 있습니다.`;
  $("#staffTableStatus").textContent = staffTableLoaded
    ? "관리자 모드 — 문의 파일의 입력②(연간근무표)가 반영돼 있습니다."
    : "관리자 모드 — 이 문의는 입력②를 올리지 않았습니다.";
  renderSourceBadges();
  updateClearButtons();
  rosterWarnToast("", "");
}
function vocReplayNote() {
  const r = (VOC_VIEW && VOC_VIEW.replay) || {};
  const tail = VOC_VIEW.formNote ? " " + VOC_VIEW.formNote : "";
  if (r.why) return "⚠ " + r.why + tail;
  if (!VOC_VIEW.hadTable) return "표를 만들기 전에 받은 문의입니다 — 입력 화면이 그 사람의 값으로 채워져 있습니다." + tail;
  if (r.matched) return `그 사람이 보던 화면 그대로입니다(${r.cells}칸 일치) — 입력 화면도 그 사람의 값이라, 이어서 눌러 보거나 다시 생성해 볼 수 있습니다.` + tail;
  if (r.forced) return `⚠ 다시 계산한 표가 ${r.diff_count}칸 달라, 문의에 기록된 표로 맞췄습니다 — 문의를 만든 앱(${VOC_VIEW.build})과 지금 앱의 판이 다를 수 있습니다.` + tail;
  return `⚠ 표가 ${r.diff_count}칸 다릅니다.` + tail;
}
// 관리자 모드의 겉모습 — 창 둘레 초록 테두리(body.voc-admin)와 맨 위 띠. 보통 화면과 헷갈리면 남의 표를 내 것으로 안다.
// 띠는 스크롤 영역 밖에 있어 표를 내려도, 입력·출력 화면을 오가도 그 자리에 있다.
function renderVocBar() {
  const bar = document.getElementById("vocViewBar");
  document.body.classList.toggle("voc-admin", !!VOC_VIEW);
  if (!bar) return;
  if (!VOC_VIEW) { bar.style.display = "none"; bar.innerHTML = ""; return; }
  bar.style.display = "";
  bar.innerHTML = `<div class="voc-view-head"><span class="voc-view-tag">관리자 모드</span>` +
    `<span><b>${esc(VOC_VIEW.name)}</b> 님의 문의 · ${esc(VOC_VIEW.time)}</span>` +
    `<span class="voc-view-btns"><button class="small" data-vocview="open">자세히</button><button class="small" data-vocview="end">끝내기</button></span></div>` +
    `<p class="voc-view-comment">${esc(VOC_VIEW.comment || "(내용 없음)")}</p>` +
    `<p class="voc-view-note">${esc(vocReplayNote())}</p>`;
}
delegateClick(document.getElementById("vocViewBar"), "button[data-vocview]", (b) => {
  if (b.dataset.vocview === "open") openVocView(); else endVocView();
});
// 끝내기 — 화면을 새로 고쳐 내 입력 화면으로 돌아간다. 관리자 모드에서는 표도 입력 화면도 계산 쪽 상태도 전부 그 문의의
// 것이라, 띠만 치우면 남의 값이 내 것처럼 남는다. 저장해 둔 내 설정은 건드리지 않았으므로 새로 고치면 그대로 돌아온다.
function endVocView() {
  if (!VOC_VIEW) return;
  if (!confirm("관리자 모드를 끝내면 화면을 새로 고쳐 내 입력 화면으로 돌아갑니다.\n지금 보던 문의의 표는 사라집니다(문의 파일은 그대로 있습니다).\n\n끝낼까요?")) return;
  window.__allowUnload = true;
  location.reload();
}
function openVocView() {
  if (!VOC_VIEW) return;
  let bd = document.getElementById("vocViewBackdrop");
  if (!bd) {
    bd = document.createElement("div");
    bd.className = "modal-backdrop"; bd.id = "vocViewBackdrop";
    bd.innerHTML = '<div class="modal voc-view-modal" role="dialog" aria-modal="true" aria-labelledby="vocViewTitle">' +
      '<div class="modal-head"><h2 id="vocViewTitle">문의 내용</h2><button data-vocview="close" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body"><p class="voc-msg" id="vocViewNote"></p><pre class="voc-view-text" id="vocViewText"></pre></div></div>';
    document.body.appendChild(bd);
    bd.addEventListener("click", (e) => { if (e.target === bd) bd.classList.remove("show"); });
    bd.addEventListener("keydown", (e) => { if (e.key === "Escape") bd.classList.remove("show"); });
    delegateClick(bd, "button[data-vocview]", () => bd.classList.remove("show"));
  }
  document.getElementById("vocViewNote").textContent = vocReplayNote();
  document.getElementById("vocViewText").textContent = VOC_VIEW.text;
  bd.classList.add("show");
  bd.querySelector("button[data-vocview]").focus();
}

// 예전에는 맨 끝에 11절 '시각화'(여정·비·궤도 — 생성 과정을 재생하는 캔버스)가 있었다. 그것을 그리려고 받을 때마다 고른
// 시드를 한 번 더 돌려(/api/trace) 생성 한 번 값의 시간을 기다렸다. 보고서에는 필요 없다는 사용자 결정으로 뺐다(2026-11-13) —
// 절·그리기 코드·그 API를 함께 걷어냈다. 되살리려면 그 커밋 직전의 magazineVizScript()와 bridge.api_trace를 볼 것.
function downloadMagazine() {
  if (!ST) return;
  downloadText(magazineHtml(), `월간근무보고_${ST.year}-${String(ST.month).padStart(2, "0")}.html`);
}

// 이 칸이 묶여 있는 규칙 — 파트장이 "왜 이 칸이냐"를 물을 때 누르는 자리(근무 선택기)에 같이 띄운다.
// 데모(여섯 가지 개념 '파문')에서 옮겨 온 간단 판정이다: 같은 블록·연속근무·같은 날 같은 조·밤 뒤 휴식.
// 엔진의 검사기를 부르지 않는다(동기·즉시). 그래서 '간단 판정'이라고 적는다 — 실제 위반 여부는 결과창.
function explainCell(sid, day) {
  const s = ST.staff.find(x => x.id === sid);
  const row = ST.grid[sid] || [];
  const nd = ST.num_days, code = row[day];
  const lines = [], cells = [];
  const push = (id, d, dist, kind) => cells.push({ sid: id, day: d, dist, kind });
  const isN = v => v === "N" || v === "NK";
  const dayLabel = d => `${d + 1}일`;
  if (!s || !code) return { lines, cells };
  // 가로: 같은 근무 블록
  let a = day, b = day;
  while (a > 0 && row[a - 1] === code) a--;
  while (b < nd - 1 && row[b + 1] === code) b++;
  for (let k = a; k <= b; k++) if (k !== day) push(sid, k, Math.abs(k - day), "block");
  const len = b - a + 1;
  if (isN(code)) {
    lines.push(`밤 블록 ${len}일(${dayLabel(a)}~${dayLabel(b)}). 뒤 이틀은 휴식(H2-5).`);
    for (let k = b + 1; k <= Math.min(nd - 1, b + 2); k++) push(sid, k, k - day, "rest");
    let gap = 0;
    for (let k = a - 1; k >= 0 && !isN(row[k]); k--) gap++;
    if (a > 0 && gap < a) lines.push(`앞 밤 블록과 간격 ${gap}일(기준 7일).`);
  } else if (DAY_BLOCK_CODES.includes(code)) {
    // 엔진(_day_work_blocks·_day_block_cap)과 같은 잣대: D·E·prn·8A·9A·10A가 이어진 것이
    // 한 블록이고, prn 계열이 하루라도 끼면 상한이 5일이다. 같은 코드끼리만 묶으면
    // D·D·8A·8A·8A를 "D 2일"로 보여 주고 3~4일이라고 말해 엔진 판정과 어긋난다.
    let p = day, q = day;
    while (p > 0 && DAY_BLOCK_CODES.includes(row[p - 1])) p--;
    while (q < nd - 1 && DAY_BLOCK_CODES.includes(row[q + 1])) q++;
    for (let k = p; k <= q; k++) if (k < a || k > b) push(sid, k, Math.abs(k - day), "block");
    const n = q - p + 1;
    const cap = row.slice(p, q + 1).some(v => PRN_FAMILY.includes(v)) ? 5 : 4;
    const rule = cap === 5 ? "prn 계열이 끼어 3~5일까지 됨(H6-1)" : "3~4일이 좋음(H6-1)";
    lines.push(n === 1 ? `하루짜리 ${shiftText(code)} — 주간 블록은 ${rule}.`
      : `주간 블록 ${n}일(${dayLabel(p)}~${dayLabel(q)}) — ${rule}.`);
  } else if (isWorkCode(code)) {
    lines.push(len === 1 ? `하루짜리 ${shiftText(code)}.` : `${shiftText(code)} ${len}일(${dayLabel(a)}~${dayLabel(b)}).`);
  }
  // 연속근무
  if (isWorkCode(code)) {
    let s0 = day, e0 = day;
    while (s0 > 0 && isWorkCode(row[s0 - 1])) s0--;
    while (e0 < nd - 1 && isWorkCode(row[e0 + 1])) e0++;
    for (let k = s0; k <= e0; k++) if (k !== day && row[k] !== code) push(sid, k, Math.abs(k - day) + 1, "run");
    const maxC = (ST.params_summary && ST.params_summary.max_consecutive_work) || 5;
    const runLen = e0 - s0 + 1 + (s0 === 0 ? (s.carry_run || 0) : 0);
    lines.push(`연속근무 ${runLen}일 구간(상한 ${maxC}일)${runLen >= maxC ? " — 한도에 닿음" : ""}.`);
    // 세로: 같은 날 같은 조
    const sameTeam = v => v === code || (isN(code) && isN(v));   // 밤 조는 N·NK가 한 조
    const team = ST.staff.filter(x => x.id !== sid && !x.is_partjang && sameTeam((ST.grid[x.id] || [])[day]));
    team.forEach(x => push(x.id, day, 1, "team"));
    const key = code === "NK" ? "N" : code;
    const min = ST.days[day] && ST.days[day].min ? ST.days[day].min[key] : undefined;
    if (min !== undefined) {
      lines.push(`${dayLabel(day)} ${shiftText(code)} ${team.length + 1}명 / 최소 ${min}명` +
        (team.length + 1 <= min ? " — 비우면 최소인력 미달(H1-1)." : " — 한 명 빠져도 됨."));
    }
    if (key === "D" || key === "E" || key === "N") {
      const seniors = team.filter(x => x.level >= 4).length;
      if (s.level >= 4) lines.push(seniors === 0 ? "이 조의 Lv4+는 이 사람뿐 — 빠지면 H1-5 위반." : `이 조 Lv4+ ${seniors + 1}명.`);
      else if (seniors === 0) lines.push("이 조에 Lv4+가 없음(H1-5).");
    }
    if (ST.days[day].weekend) {
      const wk = row.filter((v, d) => isWorkCode(v) && ST.days[d].weekend).length;
      lines.push(`주말·공휴일 근무 — 이달 ${wk}일째.`);
    }
  } else if (code === "OFF") {
    const prevN = (day >= 1 && isN(row[day - 1])) || (day >= 2 && isN(row[day - 2]) && row[day - 1] === "OFF");
    if (prevN) lines.push("밤 블록 뒤의 휴식(H2-5).");
    const short = ["D", "E", "N"].filter(k => {
      const need = ST.days[day] && ST.days[day].min ? ST.days[day].min[k] || 0 : 0;
      const have = ST.staff.filter(x => !x.is_partjang && ((ST.grid[x.id] || [])[day] === k || (k === "N" && (ST.grid[x.id] || [])[day] === "NK"))).length;
      return have < need && s.allowed.includes(k);
    });
    if (short.length) lines.push(`이날 ${short.join("·")}이(가) 모자람 — 이 사람이 후보.`);
  }
  if (isN(code) && s.night_target != null) {
    const nights = row.filter(isN).length;
    lines.push(`이달 밤 ${nights}회(목표 ${s.night_target}).`);
  }
  return { lines, cells };
}
function clearRipple() {
  document.querySelectorAll("table.grid td.rip").forEach(td => { td.classList.remove("rip", "rip-team", "rip-rest", "rip-run"); td.style.removeProperty("--rd"); });
}
function showRipple(cells) {
  clearRipple();
  for (const c of cells) {
    const td = document.querySelector(`table.grid td[data-sid="${CSS.escape(c.sid)}"][data-day="${c.day}"]`);
    if (!td) continue;
    td.classList.add("rip", c.kind === "team" ? "rip-team" : c.kind === "rest" ? "rip-rest" : "rip-run");
    td.style.setProperty("--rd", (c.dist * 70) + "ms");
  }
}

window.openPicker = function (ev, sid, day) {
  closePicker();
  const td = ev.target.closest("td");
  const isTeamB = td && td.dataset.teamb === "1";
  // 신입은 엔진이 배정하지 않는다 = 인원 수에도 안 잡힌다. 그래서 무엇을 골라도
  // 다른 사람 근무표에 영향이 없어, 파트장이 쓰는 그대로 다 열어둔다(지우기 포함).
  const staff = isTeamB
    ? { id: sid, allowed: ALL_SHIFTS, is_partjang: false }
    : ST.staff.find(s => s.id === sid);
  // 전원 공통 휴가 계열 + 그 사람의 허용 근무. 파트장은 여기서 근무 다섯만 뺀다.
  const allowed = new Set([...REST_PICK, ...staff.allowed]);
  if (staff.is_partjang) {
    // 기본 배정값(평일 상근)으로 되돌릴 길은 명단에 뭐라 적혀 있든 항상 열어둔다.
    allowed.add("8A");
    for (const k of PARTJANG_BLOCK) allowed.delete(k);
  }
  const cur = isTeamB ? ((ST.team_b_grid[sid] || [])[day] || "") : ST.grid[sid][day];
  // 야간만 보는 화면에서도 아무 근무나 고를 수 있다(사용자 2026-11-20). 예전엔 야간 넣기·빼기만 됐다 — 가려진 주간 칸을 고치면
  // 확정 때 말없이 잠겼기 때문인데, 지금은 고른 칸이 '정해 둔 칸'으로 표에 보인다. 가려진 칸의 값(엔진이 놓았던 것)은
  // 선택기에서도 보이지 않게 한다 — 그 칸은 '아직 안 정함'이다.
  const nightStage = !isTeamB && ST.night_stage;
  const undecidedCell = nightStage && !NIGHT_CODES.has(cur) && !(ST.locked || []).includes(`${sid}:${day}`) && !(ST.pending || []).includes(`${sid}:${day}`);
  const rect = td.getBoundingClientRect();

  const div = document.createElement("div");
  div.className = "picker";
  // 마우스 없이도 닫고 고를 수 있어야 한다 — 역할을 밝히고, 열 때 첫 버튼으로 포커스를
  // 옮기고, Esc로 닫으면 누른 칸으로 되돌린다. 안 하면 키보드 사용자는 이 상자를
  // 열자마자 갇힌다(배경이 그대로 조작되고, 닫을 방법도 없다).
  div.setAttribute("role", "dialog");
  div.setAttribute("aria-modal", "true");
  div.setAttribute("aria-label", `${sid} ${day + 1}일 근무 고르기`);
  // 머리에 어느 칸인지 적는다 — 선택기는 칸에서 떨어져 뜨고 칸은 26px이라, 이름·날짜가 없으면
  // 어느 사람 칸을 고치는지 잃는다(2026-10-31 검토 P8c). ✕는 폰 바텀시트에서 닫는 길.
  const head = document.createElement("div");
  head.className = "picker-head";
  head.innerHTML = `<b>${esc(sid)}</b> · ${day + 1}일 <span class="dim">지금 ${undecidedCell ? "아직 안 정함" : esc(shiftText(cur, (ST.wanted || []).includes(`${sid}:${day}`)) || "빈칸")}</span>` +
    `<button type="button" class="picker-close" aria-label="닫기">✕</button>`;
  head.querySelector(".picker-close").onclick = (e) => { e.stopPropagation(); closePicker(); };
  div.appendChild(head);
  for (const sh of ALL_SHIFTS) {
    if (!allowed.has(sh)) continue;
    const b = document.createElement("button");
    b.textContent = shiftText(sh);
    if (sh === cur && !undecidedCell) b.classList.add("current");
    b.onclick = (e) => { e.stopPropagation(); stageEdit(sid, day, sh, isTeamB); closePicker(); };
    div.appendChild(b);
  }
  // 맞교환 줄 — 그 날 그 근무를 가진 사람과 둘의 하루만 바꾼다(두 칸). 파트장·신입은
  // 엔진 인원에 안 들어가므로 바꿀 상대가 없다.
  if (nightStage) {
    const note = document.createElement("div");
    note.className = "picker-why";
    note.textContent = "여기서 고른 칸은 '정해 둔 칸'으로 표에 보이고, '나머지 자동 생성' 때 그대로 남습니다. 맞교환은 전체 표에서 됩니다.";
    div.appendChild(note);
  }
  if (!isTeamB && !staff.is_partjang && !nightStage) {
    const sep = document.createElement("div");
    sep.className = "picker-sep";
    sep.textContent = "맞교환 상대 찾기 (두 칸만 바뀜)";
    div.appendChild(sep);
    for (const sh of ["D", "E", "N", "NK", "prn", "8A", "OFF"]) {
      if (!allowed.has(sh) || sh === cur) continue;
      const b = document.createElement("button");
      b.className = "swap";
      b.textContent = "↔ " + shiftText(sh);
      b.title = `${sid} ${day + 1}일을 ${shiftText(sh)}로 — 그 날 ${shiftText(sh)}인 사람과 맞바꿀 상대를 찾습니다`;
      b.onclick = (e) => { e.stopPropagation(); findSwap(sid, day, sh); closePicker(); };
      div.appendChild(b);
    }
  }
  if (!isTeamB) {
    const why = explainCell(sid, day);
    if (why.lines.length) {
      const box = document.createElement("div");
      box.className = "picker-why";
      box.innerHTML = `<b>이 칸은</b> ` + why.lines.map(esc).join(" ") + ` <span class="dim">(이 칸만 본 판정 — 전체 검사는 '필수 위반'·'추가 검토' 탭)</span>`;
      div.appendChild(box);
      showRipple(why.cells);
    }
  }
  if (isTeamB) {
    const b = document.createElement("button");
    b.textContent = "지움";
    if (!cur) b.classList.add("current");
    b.onclick = (e) => { e.stopPropagation(); stageEdit(sid, day, "", true); closePicker(); };
    div.appendChild(b);
  }
  document.body.appendChild(div);
  // 자리 잡기 — 폰(≤680px)은 화면 아래에 붙는 바텀시트(CSS .picker.sheet). PC는 칸 아래에 띄우되,
  // 붙인 뒤 높이를 재서 화면 밖으로 나가면 칸 위로 뒤집는다. 예전엔 top = 칸 아래 + 4px만 잡아
  // 하단 행에서는 선택기가 화면 밖(폰에서는 아예 안 보임)이었다(2026-10-31 검토 P8a).
  const phone = window.matchMedia && window.matchMedia("(max-width: 680px)").matches;
  if (phone) {
    div.classList.add("sheet");
  } else {
    const h = div.offsetHeight, w = div.offsetWidth;
    const below = rect.bottom + 4;
    const top = below + h > window.innerHeight - 8 ? Math.max(8, rect.top - 4 - h) : below;
    div.style.top = top + "px";
    div.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - w - 8)) + "px";
  }
  trapPickerKeys(div);
  const first = div.querySelector("button:not(.picker-close)");
  if (first) first.focus({ preventScroll: true });
  picker = div;
  pickerCell = td;
  pickerOpenedAt = Date.now();
  td.classList.add("picking");
  ev.stopPropagation();
  setTimeout(() => document.addEventListener("click", closePicker, { once: true }), 0);
};
// 스크롤하면 닫는다 — 선택기는 position:fixed라 창·#gridPane·.grid-scroll 어느 것을 밀어도 칸은 떠나고
// 선택기만 제자리에 남아 다른 사람 행 위에 얹혔다(2026-10-31 검토 P8b). 선택기 안쪽 스크롤(목록이
// 길어 넘칠 때)과 연 직후의 포커스 이동으로 생기는 스크롤은 닫지 않는다.
let pickerOpenedAt = 0;
document.addEventListener("scroll", (ev) => {
  if (!picker) return;
  if (ev.target instanceof Node && picker.contains(ev.target)) return;
  if (Date.now() - pickerOpenedAt < 250) return;
  closePicker();
}, true);
// 화면을 돌리면(가로↔세로) 근무 고르기 상자는 닫는다 — 열 때의 너비·자리 그대로 남아 360px에서는 화면 밖으로 삐져나가고
// 제목이 한 글자씩 줄바꿈됐다(2026-11-14 화면 훑기). 너비가 바뀔 때만 닫는다: 폰은 주소창이 접힐 때도 resize가 온다(높이만 바뀐다).
let pickerViewportW = window.innerWidth;
window.addEventListener("resize", () => {
  if (window.innerWidth === pickerViewportW) return;
  pickerViewportW = window.innerWidth;
  if (picker) closePicker();
});
function closePicker() {
  // 포커스를 상자 안에 둔 채로 지우면 body로 튄다 — 그러면 키보드 사용자는 다음 칸으로
  // 갈 수가 없다. 누른 칸으로 되돌리되, **노드가 아니라 좌표로** 되돌린다: 근무를 고르면
  // 표가 통째로 다시 그려져 그 td는 이미 다른 노드다(잡아둔 참조는 화면 밖 것이 된다).
  const inside = picker && picker.contains(document.activeElement);
  const back = inside && pickerCell
    ? { sid: pickerCell.dataset.sid, day: pickerCell.dataset.day } : null;
  if (picker) { picker.remove(); picker = null; }
  if (pickerCell) { pickerCell.classList.remove("picking"); pickerCell = null; }
  clearRipple();
  if (back) focusCell(back.sid, back.day);
}

// 근무를 고르면 stageEdit가 서버를 다녀온 뒤 표를 통째로 다시 그린다 — 그 사이 잡아둔
// td는 화면 밖 노드가 된다. 그래서 좌표만 남겨두고 **다시 그린 다음** 되돌린다.
// 안 하면 한 칸 고칠 때마다 포커스가 body로 튀어 키보드로는 다음 칸에 갈 수가 없다.
let pendingFocus = null;

function focusCell(sid, day) {
  pendingFocus = { sid, day };
  restorePendingFocus();
}

function restorePendingFocus() {
  if (!pendingFocus) return;
  const el = document.querySelector(
    `td[data-pick="1"][data-sid="${CSS.escape(pendingFocus.sid)}"]` +
    `[data-day="${CSS.escape(pendingFocus.day)}"]`);
  if (el) el.focus();
}

function trapPickerKeys(div) {
  div.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { ev.preventDefault(); closePicker(); return; }
    if (ev.key !== "Tab") return;
    // Tab이 상자 밖으로 나가면 배경을 조작하게 된다 — 안에서 돌게 한다(✕는 Tab 순서에서 뺀다 — Esc가 있다).
    const btns = [...div.querySelectorAll("button:not(.picker-close)")];
    if (!btns.length) return;
    const i = btns.indexOf(document.activeElement);
    const next = ev.shiftKey ? (i <= 0 ? btns.length - 1 : i - 1)
                             : (i === btns.length - 1 ? 0 : i + 1);
    ev.preventDefault();
    btns[next].focus();
  });
}

async function stageEdit(sid, day, shift, isTeamB) {
  const before = snapshotGrid();
  try {
    ST = await api(isTeamB ? "/api/edit/team_b" : "/api/edit", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staff_id: sid, day, shift }),
    });
    render({ keepScroll: true });
    flashChanges(before);
    refreshFeedback();
  } catch (e) {}
}

async function undoEdit(sid, day) {
  const before = snapshotGrid();
  ST = await api("/api/edit/undo", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ staff_id: sid, day }),
  });
  render({ keepScroll: true });
  flashChanges(before);
  refreshFeedback();
}
window.undoEdit = undoEdit;

// ================================================================ 사이드 패널 (생성 후 정보)

// 검증 요약 상단에 붙일 상태 배너 — "이게 최선인지 아예 안 되는 건지"를 숫자 대신
// 말로 바로 알려준다. hard_count(필수 위반)와 r.hard.length(추가 검토 항목까지 합친
// 전체) 차이로 셋 중 하나를 가른다:
//   hard_count > 0            → 필수 위반이 남음(그대로 확정하면 안 됨)
//   hard_count === 0 && 잔여 > 0 → 필수는 다 지켰고 추가 검토 항목만 남음
//   전부 0                     → 완벽 배정
//
// "안전 규칙은 모두 지켰습니다"라고 쓰지 않는다. 노란색으로 남는 항목에는 월 OFF 하한(H4-1),
// 야간 6회 이상일 때의 수면오프(H7-1)처럼 사람의 안전과 직결되는 것들이 섞여 있다. (조의
// 숙련도 H1-5는 v0.85부터 필수(빨강)다 — 문구에 Lv4+를 노랑 예시로 적지 말 것. 10/30 GPT 검토 M06.) '안전'이라고 뭉뚱그리면 상세 규칙을 모르는 사람이 노란
// 목록을 안 읽고 승인한다 — 사실만 적는다: 무엇이 몇 건 남았는지.
// 필수 위반이 남은 근무표를 그대로 내려받아 확정하는 것을 막는다. 빨간 경고가 화면에
// 떠 있어도 다운로드 버튼은 그대로 눌렸고, 파일로 나가는 순간 그 근무표가 확정본이 된다.
// 무엇이 몇 건 남았는지 다시 한 번 보여주고 사람이 명시적으로 승인하게 한다.
// 최선노력(노랑) 규칙의 이름 — 엔진 _BEST_EFFORT_RULES {H6-1, H6-4, H4-1, H1-4, H4-2, H7-1}와 짝.
// 분류는 엔진이 report.hard[].best_effort로 보내므로 여기는 사람 말 설명만 둔다. 엔진 목록이 바뀌면
// tests/test_pyodide_sync.py가 잡게 이 상수 이름을 그대로 둘 것.
const BEST_EFFORT_NAMES = "주간 블록 길이(H6-1)·야간 목표 횟수(H6-4)·월 OFF 하한(H4-1)·최소인력 상한(H1-4)·긴 연속 휴무(H4-2)·수면오프(H7-1)";

// 필수 위반의 머리 줄 — 건수 옆에 **모자란 자리가 얼마나 깊은지**를 같이 적는다. 건수만 적으면 한 달 내내 초번이 없는 표(62건)가
// 사람이 넣은 칸의 연속근무만 남은 표(263건)보다 가벼워 보인다(가혹 조건 실험 2026-12-18). 머리 배너 · 확정 전 확인 창 · 탭의
// 풀이가 이 한 줄을 같이 쓴다 — 따로 적으면 한 곳만 낡는다. 숫자는 엔진이 센다(report.depth — constraints.shortage_depth).
// '절반 미만'은 0명인 칸을 뺀 수다(엔진의 half는 0명을 포함한다 — 두 조각을 더하면 '절반도 못 채운 칸' 전부).
function depthText(r) {
  const d = r && r.depth;
  if (!d) return "";
  const parts = [];
  if (d.zero) parts.push(`0명인 근무 ${d.zero}칸`);
  if (d.half - d.zero > 0) parts.push(`절반 미만 ${d.half - d.zero}칸`);
  if (d.short) parts.push(`모자란 사람 ${fmtNum(d.short)}인원-일`);
  return parts.length ? parts.join(" · ") : "모자란 자리 없음";
}
function fmtNum(x) { return Number.isInteger(x) ? String(x) : String(Math.round(x * 10) / 10); }
// 필수 위반을 **깊이 빈 칸부터** 세운다 — 0명인 칸 → 절반 미만 → 나머지 미달(빈 비율이 큰 순) → 그 밖의 규칙. 같은 깊이는 날짜순.
// 예전에는 엔진이 낸 순서(규칙별 · 날짜순)라 '15일 E 0/9'가 '1일 D 8/9' 아래 스무 줄째에 있었다. 미달 줄의 깊이는 엔진이 준
// have·need로 본다(문장을 뜯어 읽지 않는다). prn 미달은 0명이어도 '0명인 근무'에 넣지 않는다 — 깊이 숫자와 같은 셈.
function splitHardByDepth(list) {
  const shorts = [], others = [];
  for (const v of list) (v.rule === "H1-1" && v.need > 0 ? shorts : others).push(v);
  const rank = v => v.key === "prn" ? 2 : v.have <= 0 ? 0 : v.have * 2 < v.need ? 1 : 2;
  const ratio = v => (v.need - v.have) / v.need;
  shorts.sort((a, b) => rank(a) - rank(b) || ratio(b) - ratio(a) || (a.day || 0) - (b.day || 0));
  return { shorts, others };
}
// 미달이 아닌 필수 규칙의 묶음 이름 — 같은 규칙이 수십 줄이면(사람이 넣은 칸의 연속근무 260줄 등) 규칙별로 접는다.
const HARD_GROUP_NAMES = {
  "H1-2": "파트장 근무 설정과 다른 칸", "H1-3": "가능근무가 아닌 근무", "H1-5": "조에 숙련도 4 이상이 없는 날",
  "H1-6": "지정 가능자가 모자란 날", "H1-7": "밤 인원이 기준보다 많은 날", "H2-2": "야간전담의 야간 횟수가 목표와 다름",
  "H2-3": "야간이 너무 길게 이어짐", "H2-4": "하루짜리 야간", "H2-5": "야간 뒤 휴식 부족", "H2-6": "월 야간 상한 초과",
  "H2-7": "야간불가인 사람의 야간", "H2-8": "야간 바로 뒤의 근무 · 하루짜리 야간", "H3-1": "연속근무 초과", "H3-2": "E 다음 날 D",
  "H3-3": "쉬는 날 없이 D·E·야간", "H4-3": "연속 휴무가 너무 김", "H5-1": "전월 야간 뒤 휴식 미확보", "H5-2": "전월 말 단독 야간 미연결",
  "H6-3": "E 뒤 하루만 쉬고 D",
};

function confirmDownloadWithViolations() {
  const r = ST && ST.report;
  if (!r || !r.hard_count) return true;
  const { shorts, others } = splitHardByDepth(r.hard.filter(v => !v.best_effort));
  const lines = shorts.concat(others).slice(0, 5)
    .map(v => `  · ${v.rule} ${v.message}`).join("\n");
  const more = r.hard_count > 5 ? `\n  … 외 ${r.hard_count - 5}건` : "";
  const depth = depthText(r);
  return confirm(
    `필수 위반 ${r.hard_count}건이 남아 있는 근무표입니다.${depth ? `\n(${depth})` : ""}\n\n${lines}${more}\n\n` +
    `이 파일을 그대로 확정하면 위 칸은 사람이 직접 채워야 합니다.\n` +
    `그래도 내려받으시겠습니까?`);
}

function feasibilityBanner(r) {
  const total = r.hard.length;
  if (r.hard_count > 0) {
    // 두 문장만 — 무엇이 남았고 무엇을 하면 되는지. 규칙 이름 나열은 설명서에(패널의 글이 많아지면 안 읽힌다).
    // 처음 만든 표(1회차·손대기 전)에 필수 위반이 남았고 '꼼꼼히 만들기'를 안 켰으면 그 길을 알려 준다 — 평소 3개에서는
    // 전부 필수 1건인데 4번째 시도가 0건인 입력이 실제로 있었고(2026-11-19 독립 검증 D2), 안내가 "직접 고치거나 기준을
    // 조정"뿐이라 파트장은 그 표를 받아 손으로 고쳤다. 인원 구조상 못 지우는 달(하한 안내가 바로 위에 뜬다)·야간 먼저 단계·
    // 이미 고친 표·받은 문의에는 붙이지 않는다 — 다시 만들어도 안 되거나, 다시 만들면 고친 것이 사라진다.
    const fresh = (ST.round || 1) === 1 && !(ST.pending || []).length && !(ST.locked || []).length &&
      !ST.night_stage && !ST.nights_fixed && !VOC_VIEW;
    const structural = !!(lastStaffing && lastStaffing.bounds && lastStaffing.bounds.message);
    const thorough = (window.__genMode || "").includes("thorough");
    const hint = fresh && !structural && !thorough
      ? `<br>아직 손대기 전이라면 입력 화면에서 <b>🔍 꼼꼼히 만들기</b>를 켜고 다시 생성해 보세요 — 3개 대신 9개를 만들어 골라, 필수 위반이 없는 표를 찾기도 합니다.`
      : "";
    return `<p class="status-banner bad" id="hardBanner"${hint ? ' data-thorough-hint="1"' : ""}>⚠ <b>필수 위반 ${r.hard_count}건</b>${depthText(r) ? ` — <span id="hardDepth">${esc(depthText(r))}</span>` : ""}. 이대로 확정하면 안 됩니다.<br>
      아래 빨간 칸을 직접 고치거나, 인원·근무인력 기준을 조정해 다시 생성하세요.${hint}</p>`;
  }
  if (total > 0) {
    // 예전엔 여기서 "추가 검토 N건은 원칙이지만…"까지 한 문단이었다 — 같은 수와 같은 설명이 바로 아래 '추가 검토' 머리줄에 있다.
    return `<p class="side-note all-clear">필수 규칙은 모두 지켰습니다. '추가 검토' 탭을 확인한 뒤 내려받으세요.</p>`;
  }
  return "";
}

// 추가 검토(최선노력 규칙)의 묶음 이름 — 같은 종류 수십 줄을 한 줄씩 늘어놓지 않고 종류별로 접는다. 건수는 묶음마다
// 그대로 적고, 펴면 전부 나온다(요약하되 빠뜨리지 않는다 — 예전에 앞 8건만 보여 줘 뒤쪽 위반이 안 보인 적이 있다).
const SOFT_GROUP_NAMES = {
  "H1-4": "기준보다 인원이 많은 날(과배치)",
  "H6-1": "근무 블록 길이가 3~4일이 아님",
  "H6-4": "월 야간 횟수가 목표와 다름",
  "H4-1": "월 휴무일 수 부족",
  "H4-2": "원하지 않은 5일 이상 연속 휴무",
  "H7-1": "야간 6회 이상인데 수면오프(S/) 없음",
  "S14": "prn 시간 구성(8A·9A·10A)을 못 맞춘 날",
};
function issueLi(v) {
  // 항목을 누르면 그 칸(사람·날)으로, 사람이 없는 항목(최소인력·숙련도·지정)은 그날 열로 간다. 값은 data-*에만 두고
  // 클릭은 sidePane에서 위임받는다. 규칙 번호는 문장 뒤에 작게(설명서·보고서와 맞춰 보는 용도).
  return `<li class="${v.best_effort ? "soft" : "hard"}"${v.day ? ` data-day="${v.day - 1}"` : ""}${v.staff_id ? ` data-sid="${escAttr(v.staff_id)}"` : ""}` +
    `${v.day ? ' role="button" tabindex="0" title="누르면 그 칸으로 이동"' : ""}>${esc(humanizeMsg(v.message))}${ruleTag(v.rule)}</li>`;
}

// 오른쪽 패널 — 위에서부터 '지금 확인하고 판단할 일' 순서다(GPT UI 검토 261113 + 사용자 "출력 쪽 너무 지저분하다"):
//   편집 중(있을 때만) → 확인할 문제(필수 위반·인력 미달·추가 검토) → 형평성(종합·가장 낮은 축) → 조정 참고(3가지까지)
//   → 상세 자료(직원별 집계·주말 근무자·적용 조건 — 전부 접힘) → 도움말·기타. 원티드 결과는 자기 탭.
// 예전에는 18칸이 화면 네 장 분량으로 이어졌고, 위반 수가 세 군데·직원별 표가 두 군데(표 오른쪽 열과 같은 숫자)에 있었다.
// 파일 받기는 표 위 작업줄(fileBarHtml)로 갔다. 숫자와 목록은 전부 그대로다 — 순서와 기본 펼침만 바꿨다.
function renderSide() {
  const r = ST.report;
  // 접힌 칸의 열림 상태는 다시 그려도 그대로 — 칸을 고칠 때마다 패널을 다시 그리는데, 그때마다 펴 둔 표가 닫히면 못 쓴다.
  const wasOpen = {};
  sidePane.querySelectorAll("details[id]").forEach(d => { wasOpen[d.id] = d.open; });
  const hardList = r.hard.filter(v => !v.best_effort), softList = r.hard.filter(v => v.best_effort);

  // ── 맨 위: 탭 다섯(고정). 그 아래 '편집 중'은 고치는 중일 때만, 어느 탭에서나 — 표에는 편집본이 보이고 검사는
  // 적용본 기준이라는 것을 먼저 안다.
  const hasPending = ST.pending.length > 0;
  let top = `<div class="side-tabs" id="sideTabs" role="tablist" aria-label="결과 살펴보기">${sideTabsHtml()}</div>` + renderSwap();
  if (hasPending) top += `<div class="side-sec" id="pendingSec"><h3>편집 중 <span class="count-badge">미적용 ${ST.pending.length}칸</span></h3><div id="pendingBody"></div></div>`;
  // 표에는 수정 대기 칸이 보이지만 아래 목록은 마지막으로 적용한 표 기준이다 — 둘의 기준이 다른
  // 것을 적어 두지 않으면 "고쳤는데 왜 위반이 그대로냐"가 된다(10/30 GPT 검토 U06, 재현됨).
  const scopeNote = hasPending
    ? `<p class="hint scope-note">📌 아래는 <b>마지막으로 적용한 표 기준</b>입니다 — 수정 대기 ${ST.pending.length}칸은 적용한 뒤에 반영됩니다.</p>` : "";

  // ── 탭 '필수 위반' — 필수 위반 목록과 인력 미달(같은 사건을 날짜별 숫자로 본 것)
  let hardHtml = `<div class="side-sec" id="sideSummary"><h3>필수 위반 <span class="count-badge${r.hard_count ? " bad" : ""}">${r.hard_count}건</span></h3>` + scopeNote;
  if (r.timed_out) {
    // 시도는 시드 0·1·2(전략 -,W,S)로 고정이라 같은 입력이면 같은 결과다. 예전 문구는 "무작위 재시도라
    // 다시 누르면 달라질 수 있다"였는데 사실이 아니어서, 같은 버튼을 계속 누르게 만들었다.
    // 시간 제한에 걸리는 건 기기가 느릴 때라, 빠른 기기에서는 끝까지 시도한다.
    hardHtml += `<p class="status-banner warn">⏱ 시간 제한(30초)으로 시도를 다 마치지 못하고
      멈췄습니다 — 지금 결과는 그 안에서 찾은 최선입니다. 같은 입력으로 다시 눌러도 결과는
      같습니다. 더 빠른 기기(PC)에서 열면 끝까지 시도합니다.</p>`;
  }
  hardHtml += feasibilityBanner(r);
  // 잠긴 칸(손으로 고친 칸·되올린 수정본) 때문에 재생성으로 못 푸는 위반이 있으면 그 사실을
  // 배너 바로 아래에 적는다. 안 적으면 33초짜리 재생성을 몇 번이고 다시 누르게 된다(리뷰 F-20).
  if (r.locked_note) hardHtml += `<p class="hint locked-note">🔒 ${esc(r.locked_note)}</p>`;
  if (!r.hard.length) hardHtml += `<p class="side-note all-clear">필수 위반도 추가 검토 항목도 없습니다.</p>`;
  // 필수 위반은 전부, 늘 펼쳐서 — 줄이거나 접지 않는다.
  // 순서는 깊이 빈 칸부터(splitHardByDepth). 미달이 아닌 규칙이 6줄을 넘으면 규칙별로 접는다 — 같은 규칙 수십 줄이 미달 줄을
  // 화면 밖으로 밀어내지 않게. 건수는 묶음마다 그대로 적고, 펴면 전부 나온다. 미달 줄은 접지 않는다.
  if (hardList.length) {
    const { shorts, others } = splitHardByDepth(hardList);
    const fold = others.length > 6;
    const flat = fold ? shorts : shorts.concat(others);
    if (flat.length) hardHtml += `<ul class="issue-list issue-list-scroll" id="hardIssues">${flat.map(issueLi).join("")}</ul>`;
    if (fold) {
      const groups = new Map();
      for (const v of others) { if (!groups.has(v.rule)) groups.set(v.rule, []); groups.get(v.rule).push(v); }
      for (const [rule, list] of groups) {
        hardHtml += `<details class="issue-group hard-group" id="hardGroup-${escAttr(rule)}">` +
          `<summary>${esc(HARD_GROUP_NAMES[rule] || rule)} <span class="count-badge bad">${list.length}건</span></summary>` +
          `<ul class="issue-list">${list.map(issueLi).join("")}</ul></details>`;
      }
    }
  }
  // 인력 미달 — 미달이 없으면 칸 자체가 없다(예전엔 "전일 충족"만 적힌 빈 카드가 늘 떠 있었다).
  if (r.bad_days_count > 0) {
    // 아래 그리드 통계와 같은 이름으로 — 엔진의 N은 NK를 더한 값이고, prn은 prn 계열 합계(반일 0.5)다.
    const nLabel = ST.staff.some(s => s.is_nk && !s.is_partjang) ? "N+NK" : "N";
    hardHtml += `<h4 class="sub-h">인력 미달 <span class="count-badge bad">${r.bad_days_count}일</span> <small>배정/필요</small></h4>` +
      `<table class="mini-table"><tr><th>일</th><th>D</th><th>E</th><th>${nLabel}</th><th title="prn 계열 합계(반일 0.5명)">prn 합계</th></tr>` +
      r.daily.filter(d => !d.ok).map(d =>
        `<tr><td>${d.day}</td><td class="${d.counts.D < d.min.D ? "badge-bad" : ""}">${d.counts.D}/${d.min.D}</td>` +
        `<td class="${d.counts.E < d.min.E ? "badge-bad" : ""}">${d.counts.E}/${d.min.E}</td>` +
        `<td class="${d.counts.N < d.min.N ? "badge-bad" : ""}">${d.counts.N}/${d.min.N}</td>` +
        `<td class="${d.counts.prn < d.min.prn ? "badge-bad" : ""}">${d.counts.prn}/${d.min.prn}</td></tr>`
      ).join("") + "</table>" +
      // 미달 (날짜, 근무)마다 "누구를 넣으면 채워지나" — 생성 뒤 Worker에 따로 물어 채운다
      '<div id="fillHintsBox" class="side-note">채울 수 있는 사람을 찾는 중…</div>';
  }
  hardHtml += "</div>";

  // ── 탭 '추가 검토' — 종류별로 묶어 접는다. 몇 건 안 되면(6건 이하) 펴 둔다.
  let softHtml = `<div class="side-sec" id="softSec"><h3>추가 검토 <span class="count-badge">${softList.length}건</span></h3>` + scopeNote;
  if (softList.length) {
    const groups = new Map();
    for (const v of softList) { if (!groups.has(v.rule)) groups.set(v.rule, []); groups.get(v.rule).push(v); }
    softHtml += `<p class="side-note soft-lead">지키는 게 원칙이지만 인원 사정상 못 맞출 수 있는 항목입니다. 한 번 보고 넘어가면 됩니다.</p>`;
    for (const [rule, list] of groups) {
      softHtml += `<details class="issue-group" id="softGroup-${escAttr(rule)}"${softList.length <= 6 ? " open" : ""}>` +
        `<summary>${esc(SOFT_GROUP_NAMES[rule] || rule)} <span class="count-badge">${list.length}건</span></summary>` +
        `<ul class="issue-list">${list.map(issueLi).join("")}</ul></details>`;
    }
  } else {
    softHtml += `<p class="side-note all-clear">추가 검토 항목이 없습니다.</p>`;
  }
  softHtml += "</div>";

  // ── 탭 '형평성' — 종합과 가장 낮은 축(축별 막대·누적·산식은 접힘 안에) + 조정 참고(세 가지까지, 나머지는 접힘)
  const fairHtml = (renderFairScore() + renderBurdenSummary()) ||
    `<div class="side-sec"><p class="side-note">형평성 점수를 낼 수 없는 표입니다(견줄 사람이 없습니다).</p></div>`;

  // ── 탭 '상세 자료' — 여기서부터 끝까지(html)
  let html = "";
  // ── 상세 자료 — 필요할 때 펴 보는 것들. 전부 접혀 있다.
  // 직원별 집계: 공정 배분 참고용으로 "야간편차"(일반 간호사 평균 대비, 파트장·NK 제외)를 같이 보여준다.
  const staffById = {};
  for (const s of ST.staff) staffById[s.id] = s;
  const nightPool = r.per_person.filter(p => {
    const s = staffById[p.id];
    return s && !s.is_partjang && !s.is_nk;
  });
  const avgNights = nightPool.length
    ? nightPool.reduce((sum, p) => sum + p.nights, 0) / nightPool.length : 0;
  html += `<h3 class="side-group">상세 자료</h3>`;
  html += `<details class="side-sec" id="personSec"><summary><h3 style="display:inline">직원별 집계 <span class="count-badge">${r.per_person.length}명</span></h3></summary>` +
    `<p class="hint">야간편차: 일반 간호사 평균 ${avgNights.toFixed(1)}일 대비(파트장·NK 제외). ±2 이상은 굵게 — 많고 적음이지 좋고 나쁨이 아닙니다.</p>` +
    '<div style="overflow-x:auto"><table class="person-table"><tr><th>이름</th><th>OFF</th><th>야간</th><th>야간편차</th><th>근무</th></tr>' +
    r.per_person.map(p => {
      const s = staffById[p.id];
      const inPool = s && !s.is_partjang && !s.is_nk;
      let devText = "—", devCls = "";
      if (inPool) {
        const dev = Math.round((p.nights - avgNights) * 10) / 10;
        devText = dev > 0 ? `+${dev}` : `${dev}`;
        // 예전엔 적은 쪽을 초록, 많은 쪽을 빨강으로 칠해 "적으면 좋다"로 읽혔다 — 방향에는 색을 쓰지 않고 차이가 큰 것만 굵게.
        if (Math.abs(dev) >= 2) devCls = "dev-far";
      }
      return `<tr class="${p.off_ok ? "" : "warn-row"}"><td>${esc(p.id)}</td><td>${p.off}</td>` +
        `<td>${p.nights}</td><td class="${devCls}">${devText}</td><td>${p.workdays}</td></tr>`;
    }).join("") +
    "</table></div></details>";

  // 주말·공휴일 근무자 명단 — "이번 주말에 누가 서나"를 그리드를 훑지 않고 본다
  html += renderWeekendRoster();


  // 원티드 결과 — 자기 탭('원티드')에 펼쳐서. 미반영부터 사유와 함께, 그 뒤에 반영된 것. 신청이 없는 달에도 탭은 있다(없다고 적는다).
  let wantedHtml = `<div class="side-sec" id="wantedSec">`;
  if (r.requests_all.length > 0) {
    const rejectedN = r.requests.total - r.requests.accepted;
    const ordered = r.requests_all.filter(q => !q.accepted).concat(r.requests_all.filter(q => q.accepted));
    wantedHtml += `<h3>원티드 결과 <span class="count-badge${rejectedN ? " bad" : ""}">반영 ${r.requests.accepted}/${r.requests.total}${rejectedN ? ` · 미반영 ${rejectedN}` : ""}</span></h3>` + scopeNote +
      (rejectedN ? `<p class="side-note">미반영 ${rejectedN}건이 위에 있습니다 — 왜 안 됐는지는 '반려' 아래에 적혀 있습니다.</p>` : `<p class="side-note all-clear">신청 ${r.requests.total}건이 모두 반영됐습니다.</p>`) +
      // 이름·날짜·유형은 줄바꿈하지 않는다 — 반려 사유가 길면 좁은 패널에서 이름이 한 글자씩 세로로 쌓였다. 날짜는 그 달 것뿐이라 '9/1'로 줄인다.
      '<table class="mini-table wanted-table"><tr><th>이름</th><th>날짜</th><th>유형</th><th>결과</th></tr>' +
      ordered.map(q => `<tr><td>${esc(q.staff_id)}</td><td title="${escAttr(q.date)}">${esc(shortDate(q.date))}</td><td>${esc(q.type)}</td>` +
        `<td class="${q.accepted ? "badge-ok" : "badge-bad"}">${q.accepted ? "수용" :
          `반려<br><span style="font-weight:400;font-size:10px;color:var(--sub)">${esc(q.reason || "")}</span>`}</td></tr>`).join("") +
      "</table>";
  } else {
    wantedHtml += `<h3>원티드 결과 <span class="count-badge">0건</span></h3><p class="side-note">이 달 입력①에 원티드 신청이 없습니다.</p>`;
  }
  wantedHtml += "</div>";

  // 적용 조건(예전 '입력 요약') — 이 표를 만들 때 쓴 값. 공휴일은 **이 달의 달력**(ST.days)에서 센다. 예전엔
  // params_summary.holidays(1년치 표)의 길이를 그대로 찍어 11월에 "공휴일 18개"가 나왔다(2026-10-31 검토 P1).
  const ps = ST.params_summary;
  const satSun = ST.days.filter(d => d.dow === "토" || d.dow === "일").length;
  const holOnly = ST.days.filter(d => d.weekend && d.dow !== "토" && d.dow !== "일").length;
  html += `<details class="side-sec" id="condSec"><summary><h3 style="display:inline">적용 조건</h3></summary><ul class="issue-list" style="font-size:12px">
    <li style="background:var(--code-bg)" id="inputSummaryLine">${ST.year}년 ${ST.month}월 · ${ST.staff.length}명 ·
    월최대야간 ${ps.max_nights}일 · NK ${ps.nk_count}명 · 공휴일 ${holOnly}개(주말 ${satSun}일)</li>` +
  `</ul><p class="side-note">이 근무표를 만들 때 쓴 값입니다. 바꾸려면 '← 입력 이동'.</p></details>`;

  // 예전엔 '상세 도구' 접힘 안에 야간 패턴·수정 전 확인·시도 점수표·처리 로그·변경 안내 초안이 있었다. 앞의 넷은 파트장이 읽을 것이
  // 아니라 걷어냈고(사용자 2026-11-16 "출력 정보 많은데 다 필요한 거야?" → "6개 정리"): 야간 패턴·처리 로그는 월간 보고서와 문의
  // 파일에 남고, 수정 전 확인은 '수정주의근무' 체크의 풀이로 옮겼고, 시도 점수표는 관리자 모드에서만 보인다(아래).
  // 변경 안내 초안도 뺐다(사용자 2026-11-26 — 위 '변경 안내 초안은 뺐다' 주석).

  // 시도 점수표 — 시드마다 어떤 숫자로 견줘 어느 것을 골랐는지. 앞 열이 다르면 뒤 열은 보지 않는다
  // (운영 필수 → 숙련도 → 공평성 → 전체 하드, 2026-10-30 결정). 공평성은 주말·야간·D/E·원티드 미반영의 합(사람·일 수).
  // 관리자 모드에서만(받은 문의를 다시 볼 때 "왜 이 시드를 골랐나"를 따지는 표다) — 파트장 화면에서는 열 한 개짜리 숫자 표가
  // 읽히지 않았고, 줄을 누르면 표·다운로드가 통째로 바뀌는 큰 동작이라 모르고 누르면 사고다.
  if (VOC_VIEW && ST.attempt_table && ST.attempt_table.length > 0) {
    const rows = ST.attempt_table;
    // 꼼꼼히 만들기(9회)면 줄이 아홉이라 옆 칸이 길어진다 — 점수 상위 3줄(+지금 보는 표)만 펴고 나머지는 접는다.
    const ranked = [...rows].sort((a, b) => (attemptBetter(a, b) ? -1 : attemptBetter(b, a) ? 1 : 0));
    const shown = new Set(ranked.slice(0, 3).map(a => a.seed));
    shown.add(ST.current_seed);
    const folded = rows.filter(a => !shown.has(a.seed)).length;
    const thoroughRun = (window.__genMode || "").includes("thorough");
    html += `<div class="side-sec" id="attemptSec"><h3>시도 점수표 <span class="count-badge">시드 ${rows.length}개</span> <span class="count-badge">관리자</span>` +
      `<span class="tap-hint">줄을 누르면 그 시드의 표로 바뀝니다(다운로드도 그 표)</span></h3>` +
      // 열이 열한 개라 좁은 패널(폰·307px)에서는 넘친다 — 가로 스크롤 상자에 넣는다(표가 잘려 마지막 열이 안 보였다)
      `<div class="attempt-scroll"><table class="mini-table attempt-table${attemptTableExpanded ? " expanded" : ""}"><tr><th>시드</th><th title="최소인력·지정·연속근무 등 그날 병동이 못 돌아가는 필수 위반">운영필수</th>` +
      '<th title="조에 숙련도 4 이상이 없는 횟수(H1-5)">숙련도</th><th title="예전에 고르던 기준(2×횟수+주말+조구성+단독+미반영) — 지금은 참고용이고 고르는 기준은 맨 오른쪽 점수다">공평성 합</th><th title="최선노력 규칙까지 포함한 전체 하드 위반">전체</th>' +
      '<th title="같은 조건끼리 D·E·N 횟수가 가능일 비례 목표에서 벗어난 날수의 합(×2로 가장 무겁게)">횟수</th>' +
      '<th title="같은 조건끼리 주말 근무가 평균에서 벗어난 날수">주말</th>' +
      '<th title="날짜·조마다 레벨 띠(1-2·3·4-5) 구성이 병동 비율에서 벗어난 사람 수의 합">조구성</th>' +
      '<th title="혼자 Lv4+인 조에 선 횟수가 고연차 평균에서 벗어난 횟수의 합">단독</th>' +
      '<th title="반려된 원티드 신청 건수">미반영</th>' +
      '<th title="형평성 점수(50~100, 높을수록 좋음) — 운영필수·숙련도가 같은 표끼리는 이 점수가 높은 표를 고른다. ✓보다 높은 줄이 있으면 그 표에는 필수 위반이 더 많다" class="disp-col">점수</th></tr>' +
      rows.map(a => {
        const cur = a.seed === ST.current_seed;
        const cls = (a.chosen ? "chosen " : "") + (cur ? "current " : "") + (shown.has(a.seed) ? "" : "attempt-fold");
        const mark = (a.chosen ? " ✓" : "") + (cur ? " ◀" : "");
        const v = k => (a[k] === undefined ? "–" : a[k]);
        return `<tr class="${cls}" data-seed="${a.seed}" role="button" tabindex="0" ` +
          `title="${escAttr(cur ? "지금 보는 표" : `시드 ${a.seed}의 표로 바꿔 보기`)}"><td>${a.seed}${a.strategy && a.strategy !== "-" ? `<small class="strat" title="${escAttr(STRATEGY_HELP[a.strategy] || a.strategy)}">${a.strategy}</small>` : ""}${mark}</td><td>${a.blocking}</td><td>${a.h15}</td><td><b>${a.fairness}</b></td><td>${a.hard}</td>` +
          `<td>${v("count")}</td><td>${v("weekend")}</td><td>${v("mix")}</td><td>${v("sole")}</td><td>${v("wanted")}</td><td class="disp-col" data-disp="${a.disp == null ? "" : Math.round(a.disp)}">${a.disp == null ? "–" : Math.round(a.disp)}</td></tr>`;
      }).join("") +
      '</table></div>' +
      (folded ? `<p class="side-note"><button class="linklike attempt-more" data-n="${folded}">${attemptTableExpanded ? "점수 상위 3줄만 보기" : `나머지 ${folded}개 시드 보기`}</button></p>` : "") +
      // 열 제목 설명은 툴팁(마우스 올리기)만으로는 폰에서 볼 수 없다 — 작은 글자로 같은 내용을 둔다.
      `<details class="attempt-cols"><summary>열 뜻</summary><dl class="def-list">` +
      [["시드", "같은 입력을 다른 출발점으로 돌린 번호(글자 W 주말 몫 우선 · S 고연차 먼저 · B 블록 이어가기 먼저)"],
       ["운영필수", "최소인력·지정·연속근무처럼 그날 병동이 못 돌아가는 필수 위반 수"], ["숙련도", "조에 숙련도 4 이상이 없는 횟수"],
       ["공평성 합", "예전에 고르던 기준 — 2×횟수 + 주말 + 조구성 + 단독 + 미반영(낮을수록 고름). 지금은 참고용"], ["전체", "노란 추가 검토까지 더한 위반 수"],
       ["횟수", "D·E·N 횟수가 목표에서 벗어난 날수 합"], ["주말", "주말 근무가 평균에서 벗어난 날수"],
       ["조구성", "조의 숙련도 띠 구성이 병동 비율에서 벗어난 사람 수"], ["단독", "혼자 Lv4+인 조에 선 횟수의 쏠림"],
       ["미반영", "반려된 원티드 신청 수"],
       ["점수", "화면 '형평성 점수'와 같은 숫자(50~100) — 운영필수·숙련도가 같은 표끼리는 이 점수가 높은 표를 고른다. ✓보다 높은 줄이 있으면 그 표에는 필수 위반이 더 많다"]]
        .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("") + `</dl></details>` +
      `<ul class="note-lines side-note"><li>앞 열부터 견줘 다르면 뒤 열은 보지 않습니다 — 운영 필수 → 숙련도 → 공평성 → 전체.</li>` +
      `<li>✓ = 점수가 가장 좋은 시드(기본값), ◀ = 지금 보는 표.</li><li><b>줄을 누르면 그 시드의 표로 바뀝니다</b>(다운로드도 그 표).</li>` +
      `${thoroughRun ? `<li>🔍 꼼꼼히 만들기로 근무표 ${rows.length}개를 만들어 골랐습니다${rows.length < THOROUGH_ATTEMPTS ? "(중간에 멈춤)" : ""}.</li>` : ""}` +
      `${(window.__genMode || "").startsWith("parallel") ? `<li>시드 ${rows.length}개를 여러 코어로 동시에 계산했습니다.</li>` : ""}</ul></div>`;
  }


  // 도움말 · 기타 — '상세 자료' 탭 맨 아래. 한 줄 전체가 누르는 자리다(작은 글씨 한 문단에 '·'로 이어 붙였더니 폰에서 무엇이
  // 버튼인지 알 수 없었다, 2026-11-11).
  // **일반 사용자에게 보이는 줄은 셋이다 — 문의하기 · 월간 보고서 받기 · 관리자 모드.** 개발·검증 보고서 묶음('보고서 받기')만
  // 관리자 비밀번호를 통과한 뒤에 그 아래에 나온다(ADMIN_OK — 아래 openVocGate. 문의 파일까지 열 필요는 없다). 잠가서 보이는 것이
  // 아니라 줄 자체를 그리지 않는다. 월간 보고서는 세 번 오갔다: 11-24 누구에게나 → 11-25 관리자 비밀번호 뒤로("메뉴 자체가 안
  // 보이게") → **12-09 다시 누구에게나**(사용자: "관리자 모드로 안 들어가도 월간 보고서는 보이게 해 — 일반 사용자도 받아 가는 거야").
  // 마지막 결정이 '누구에게나'다 — 옛 결정으로 되돌리지 말 것. 그 밖의 일반 사용자 줄은 늘리지 말 것.
  // 줄 끝 표시는 그 줄이 하는 일을 말한다(사용자 2026-11-13): 받는 것은 ⬇, 관리자 모드는 표시 없음 — 꺾쇠(›)는 '다음 화면으로'로
  // 읽히는데 관리자 모드는 비밀번호를 묻는 숨은 길이라 이끌 것이 없다.
  const adminOn = !!(ADMIN_OK || VOC_VIEW);
  html += `<div class="side-sec side-exp"><h3>도움말 · 기타</h3><div class="exp-list">` +
    // 문의는 적용 안 한 편집이 있어도 받을 수 있다(그 편집까지 담긴다).
    `<button class="exp-item" id="expVocBtn" onclick="openVocDialog()" ` +
      `title="이름과 내용을 적으면 지금 입력·근무표·고친 기록이 파일 하나(.json)로 받아집니다 — 이 기기에 저장만 됩니다">` +
      `<span class="exp-name">문의하기</span><span class="exp-go" aria-hidden="true">⬇</span></button>` +
    // 월간 보고서 — 누구나 받는다(2026-12-09). 적용 안 한 편집이 있거나 야간만 보는 중이면 못 받는 것은 출력①②와 같다(그때는 잠긴 채로 이유를 적는다).
    `<button class="exp-item" id="expMagBtn" onclick="if (confirmDownloadWithViolations()) downloadMagazine()"${hasPending || ST.night_stage ? " disabled" : ""} ` +
        `title="${hasPending ? "고치는 중인 칸이 있어 잠겼습니다 — 적용하거나 전체 취소한 뒤에 받을 수 있습니다"
          : ST.night_stage ? "야간만 보는 중이라 잠겼습니다 — '나머지 자동 생성'이나 '전체 보기' 뒤에 받을 수 있습니다"
          : "검증·일별 인원·주말 명단·사람별 집계·부담·원티드·고정 칸·야간·점수표·처리 기록을 한 파일(HTML)에 — 열어서 인쇄하면 PDF"}">` +
        `<span class="exp-name">월간 보고서 받기${hasPending || ST.night_stage ? ' <small class="exp-lock">잠김</small>' : ""}</span><span class="exp-go" aria-hidden="true">⬇</span></button>` +
    `<button class="exp-item" id="expAdminBtn" onclick="openVocGate()" ` +
      `title="받은 문의 파일(.json, 예전 것은 .zip)을 올려 그 사람이 보던 화면을 다시 보거나 보고서를 받습니다 — 비밀번호가 필요합니다">` +
      `<span class="exp-name">관리자 모드</span></button>` +
    (adminOn
      // 보고서 받기 — 개발·검증 보고서 묶음(openReportsGate). 관리자 비밀번호를 통과했으면 그 비밀번호로 열려 다시 묻지 않는다(2026-12-09).
      ? `<button class="exp-item" id="expReportsBtn" onclick="openReportsGate()" ` +
        `title="개발·검증 보고서 묶음(HTML)">` +
        `<span class="exp-name">보고서 받기</span><span class="exp-go" aria-hidden="true">⬇</span></button>`
      : "") +
    `</div></div>`;
  const cur = sideTab();
  const pane = (name, inner) => `<div class="tab-pane${name === cur ? " on" : ""}" data-pane="${name}" role="tabpanel">${inner}</div>`;
  sidePane.innerHTML = top + pane("fair", fairHtml) + pane("hard", hardHtml) + pane("soft", softHtml) + pane("wanted", wantedHtml) + pane("more", html);
  // 다시 그리기 전에 펴 두었던(또는 닫아 둔) 칸은 그대로 — 기본값은 처음 한 번만 쓴다.
  sidePane.querySelectorAll("details[id]").forEach(d => { if (d.id in wasOpen) d.open = wasOpen[d.id]; });
  renderPending();
  renderNextMonthCard();
}
// 예전 '상세 도구' 접힘의 열림 기억 — 접힘을 걷어냈으니 지운다
try { localStorage.removeItem("ns_expert_open"); } catch (e) { /* 읽는 곳이 없다 */ }

// 엔진 메시지의 내부 표기를 사람 말로 — 화면에만 적용한다(파일·보고서는 엔진 문구 그대로).
// 규칙 번호는 ruleTag로 문장 뒤에 작게 붙인다.
const HUMANIZE = [
  [/퐁당퐁당\s*\(월경계\)/g, "쉼-근무-쉼 하루짜리 근무(전월과 이어짐)"],
  [/퐁당퐁당/g, "쉼-근무-쉼 하루짜리 근무"],
  [/확정표 기준/g, "마지막으로 적용한 표 기준"],
];
function humanizeMsg(s) { let t = String(s || ""); for (const [re, to] of HUMANIZE) t = t.replace(re, to); return t; }
function ruleTag(rule) { return rule ? ` <small class="rule">${esc(rule)}</small>` : ""; }

// 다운로드 뒤에 뜨는 '다음 달 준비' 카드 — 출력②를 다음 달 입력②로 올리는 것이 달 사이의 유일한
// 이어짐인데, 결과 화면에 안내 한 줄뿐이었다(2026-10-31 검토 §3). 내려받은 뒤에만 보인다.
let nextMonthCardOn = false;
function renderNextMonthCard() {
  const box = $("#nextMonthCard");
  if (!box) return;
  if (!nextMonthCardOn || !ST) { box.innerHTML = ""; return; }
  const ny = ST.month === 12 ? ST.year + 1 : ST.year, nm = ST.month === 12 ? 1 : ST.month + 1;
  box.innerHTML = `<div class="next-month-card"><b>다음 달 준비</b><ol>` +
    `<li>연월을 <b>${ny}년 ${nm}월</b>로</li>` +
    `<li>지금 받은 <b>출력②(연간근무표)</b>를 <b>입력②</b> 칸에</li>` +
    `<li>새 <b>입력①</b> — 양식(다운로드)을 받아 ${nm}월 신청을 채워 올리기</li></ol>` +
    `<p class="hint">입력①·②를 올리고 생성하면 잔휴·연속근무·야간블록이 이어집니다.</p></div>`;
}


// 미달 날 채울 후보 — 서버(new_hard_keys)가 "넣어도 새 필수 위반이 없는 사람"을 골라 준다.
async function refreshFillHints() {
  const box = document.getElementById("fillHintsBox");
  if (!box || !ST) return;
  try {
    const r = await api("/api/fill_hints", { method: "POST" });
    const items = (r && r.items) || [];
    if (!items.length) { box.textContent = ""; return; }
    box.className = "";
    box.innerHTML = '<ul class="burden-list">' + items.map(it => {
      const ok = it.ok.map(c => `<span class="who" title="${escAttr(c.warnings.length ? "최선노력 위반 생김: " + c.warnings.join(", ") : "새 위반 없음")}">${esc(c.id)}</span>` +
        (c.warnings.length ? `<small>(${esc(c.warnings.join(","))})</small>` : "")).join(", ");
      const bl = it.blocked.length ? ` <small>· 넣으면 필수 위반 ${it.blocked.length}명(${esc([...new Set(it.blocked.flatMap(b => b.rules))].join(","))})</small>` : "";
      return `<li>${it.day}일 ${esc(it.key)} ${it.have}/${it.need}명 → 위반 없이 넣을 수 있는 사람: ${ok || "<b>없음</b>"}${bl}</li>`;
    }).join("") + "</ul>" +
      // 안내는 한 줄(사용자 2026-11-16 "4-6만 정리" — 세 줄이 같은 말을 나눠 하고 있었다)
      '<p class="side-note">추천일 뿐이라 다른 사람을 넣어도 됩니다 — 쉬는 사람 중 넣어도 새 필수 위반이 없는 사람(잠긴 칸·원티드 제외), 괄호는 생기는 추가 검토.</p>';
  } catch (e) {
    box.textContent = "";
  }
}

// 주말·공휴일마다 누가 서는지 — D·E·N 이름과 최소인력 대비 인원
function renderWeekendRoster() {
  const days = (ST.days || []).map((d, i) => ({ ...d, i })).filter(d => d.weekend);
  if (!days.length) return "";
  const generals = ST.staff.filter(s => !s.is_partjang);
  const rows = days.map(d => {
    const who = { D: [], E: [], N: [] };
    for (const s of generals) {
      const v = (ST.grid[s.id] || [])[d.i];
      if (v === "D") who.D.push(s.id); else if (v === "E") who.E.push(s.id); else if (v === "N" || v === "NK") who.N.push(s.id);
    }
    const cell = k => {
      const need = (d.min && d.min[k]) || 0;
      const short = need && who[k].length < need;
      return `<td class="${short ? "badge-bad" : ""}" title="${escAttr(who[k].join(", ") || "없음")}">${who[k].length}${need ? `/${need}` : ""}<br><small>${esc(who[k].join(" "))}</small></td>`;
    };
    return `<tr><td>${d.n}일 ${esc(d.dow)}</td>${cell("D")}${cell("E")}${cell("N")}</tr>`;
  }).join("");
  return `<details class="side-sec" id="weekendSec"><summary><h3 style="display:inline">주말·공휴일 근무자 <span class="count-badge">${days.length}일</span></h3></summary>` +
    '<table class="mini-table weekend-roster"><tr><th>날</th><th>D</th><th>E</th><th>N</th></tr>' + rows + "</table>" +
    '<p class="side-note">인원/최소인력과 이름. 빨강은 미달.</p></details>';
}

// 공정성 점수(0~100) — 축 다섯(근무횟수·주말·야간·원티드·숙련)을 막대로, 종합은 큰 숫자로. 점수는
// 기준선 201개 달 가운데 이 달보다 쏠린 달의 비율(백분위)이라 병동 크기·달 길이와 무관하게 읽힌다.
// 축마다 '왜 그 점수인지' 한 줄(text)을 함께 보인다 — 숫자만 있으면 믿지 않고, 숫자 없이 글만 있으면 견주지 못한다.
function fairGradeClass(g) { return g === "good" ? "good" : g === "mid" ? "warn-text" : g === "low" ? "bad" : ""; }
// 표 위 상태 띠의 공정성 한 숫자 — 편집 중이면 "원래 → 수정 후"를 같이 보인다(둘 다 엔진이 센 값: fair·fair_edited).
// 점수가 낮아도 막지 않는다 — 병동 사정은 파트장이 안다. 누르면 오른쪽 '공정성 점수' 칸으로 간다.
function fairOneNumber(f) { return !f || f.total == null ? "–" : String(Math.round(f.total)); }
// 1단계(야간만 보기)에서는 종합 점수 대신 '야간 균등' 축 하나만 — 종합에는 주말·근무횟수처럼 2단계에서 다시
// 짜일 주간 몫이 섞여 있어, 야간을 아무리 고쳐도 엉뚱하게 오르내린다.
function nightAxis(f) { return f && Array.isArray(f.axes) ? f.axes.find(a => a.key === "night") : null; }
// 축 점수의 화면 값 — 형평성 점수와 같은 눈금(50~100)으로 엔진이 옮겨 준 값(shown)이다(사용자 2026-12-19: "형평성 점수는 50~100 사이로").
// 예전 판이 만든 문의 파일에는 shown이 없다 — 그때는 그 판이 보여 주던 값(score) 그대로 보인다.
function axisShown(a) { return a.shown != null ? a.shown : a.score; }

// 글 덩어리를 줄로 나눈다(사용자 2026-11-16: "출력 화면에 정보가 많은데 줄바꿈이 없어 정신없다"). 엔진이 주는 설명은 한 문자열이라
// 쉼표·가운뎃점·마침표로 이어 붙어 온다 — 괄호 밖의 구분자에서만 가른다(괄호 안의 "목표 34.3, +9.7"은 한 덩어리).
function splitTop(s, sep) {
  const out = []; let depth = 0, cur = "";
  s = String(s || "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && s.startsWith(sep, i)) { out.push(cur); cur = ""; i += sep.length - 1; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map(t => t.trim()).filter(Boolean);
}
// 구분자로 이어진 지표를 줄마다 — 단, 조각이 짧은 값('D 7 · E 7 · N 4')이면 한 줄로 둔다(그건 한 덩어리 값이다)
function phraseLines(text, sep) {
  const parts = splitTop(text, sep);
  return parts.length > 1 && parts.every(p => p.length >= 10) ? parts.map(esc).join("<br>") : esc(text);
}
// 문장마다 한 줄 — '다.'·'.'로 끝나는 곳에서 가른다(괄호 안은 그대로)
function sentenceLines(text) {
  const parts = splitTop(text, ". ").map((t, i, a) => (i < a.length - 1 && !/[.!?]$/.test(t)) ? t + "." : t);
  return `<ul class="note-lines">${parts.map(p => `<li>${esc(p)}</li>`).join("")}</ul>`;
}
// '머리: 가, 나, 다' → 머리는 굵게, 뒤는 한 사람씩 작은 칸으로(괄호는 작게)
function chipLine(text) {
  const t = String(text || ""), k = t.indexOf(": ");
  const head = k > 0 ? t.slice(0, k) : "", body = k > 0 ? t.slice(k + 2) : t;
  const chips = splitTop(body, ", ").map(c => `<span class="chip">${esc(c).replace(/\(([^()]*)\)$/, "<small>($1)</small>")}</span>`).join("");
  return `${head ? `<b class="chip-head">${esc(head)}</b>` : ""}<span class="chips">${chips}</span>`;
}
function renderFairScore() {
  const f = ST.fair;
  if (!f || !Array.isArray(f.axes)) return "";
  if (ST.night_stage) {
    const a = nightAxis(f); if (!a || a.score == null) return "";   // 야간 대상이 없으면 견줄 수 없음
    const ae0 = nightAxis(ST.fair_edited), ae = ae0 && ae0.score != null ? ae0 : null;
    return `<div class="side-sec fair-sec" id="fairSec"><h3>야간 균등 <span class="count-badge">${esc(a.grade ? a.grade.label : "")}</span></h3>` +
      `<div class="fair-total"><b class="${fairGradeClass(a.grade && a.grade.key)}" data-fair-total="${Math.round(axisShown(a))}">${Math.round(axisShown(a))}</b><span class="fair-total-sub">/ 100 · ${esc(a.unit || "")}</span>` +
      (ae ? `<span class="fair-edited">→ 수정 후 <b class="${fairGradeClass(ae.grade && ae.grade.key)}">${Math.round(axisShown(ae))}</b></span>` : "") + `</div>` +
      `<p class="hint">야간 단계에서는 야간 균등만 봅니다. 종합 형평성 점수(근무횟수·주말·원티드·숙련 분산)는 나머지를 짠 뒤에 나옵니다.</p></div>`;
  }
  const total = f.total == null ? "–" : Math.round(f.total);
  const gcls = fairGradeClass(f.grade && f.grade.key);
  // 편집 중(미적용)이면 엔진이 편집본으로 다시 센 점수(fair_edited)를 "원래 → 수정 후"로 나란히 — 적용·취소하면 사라진다
  const fe = ST.fair_edited;
  const feAxes = fe ? Object.fromEntries((fe.axes || []).map(a => [a.key, a])) : null;
  let html = `<div class="side-sec fair-sec" id="fairSec"><h3>형평성 점수 <span class="count-badge">${esc(f.grade ? f.grade.label : "")}</span></h3>` +
    `<div class="fair-total"><b class="${gcls}" data-fair-total="${total}">${total}</b><span class="fair-total-sub">/ 100 · 종합</span>` +
    (fe ? `<span class="fair-edited">→ 수정 후 <b class="${fairGradeClass(fe.grade && fe.grade.key)}" data-fair-edited-total="${fairOneNumber(fe)}">${fairOneNumber(fe)}</b> <small>(${esc(fe.grade ? fe.grade.label : "")} · 미적용 편집 ${ST.pending.length}칸 반영)</small></span>` : "") +
    `</div>` +
    // 가장 낮은 축 — 가중 평균에 가려진 축을 한 글자로. 견준 사람이 10명 밑이면 '인원 적음'도 함께(백분위는 서도 뜻이 흔들린다).
    (f.lowest ? `<p class="fair-lowest" data-fair-lowest="${escAttr(f.lowest.key)}">가장 낮은 축: <b class="${fairGradeClass(f.lowest.grade && f.lowest.grade.key)}">${esc(f.lowest.name)} ${Math.round(f.lowest.score)}</b>${f.few_people ? ` · <span class="warn-text">견준 사람 ${f.people}명 — 인원 적음</span>` : ""}</p>` : "") +
    // 부담이 가장 큰 사람 — 평균이 고른 달에도 한 사람에게 몰릴 수 있어 따로 한 줄(엔진 fairscore.burden_view. 표는 그대로다)
    (f.most_burdened ? `<p class="fair-lowest" id="fairTopBurden" data-top-burden="${escAttr(f.most_burdened.id)}">부담이 가장 큰 사람: <b>${esc(f.most_burdened.id)}</b> <span class="fair-top-why">${esc(String(f.most_burdened.text || "").split(" — ").slice(1).join(" — "))}</span></p>` : "") +
    // 면책은 한 줄 — 접힘 끝의 "낮아도 파트장이 그대로 두거나 고칩니다"와 같은 말이라 합쳤다(사용자 2026-11-16)
    `<p class="side-note fair-ref">참고용 점수입니다 — 필수 규칙과 별개라, 낮아도 병동 사정에 따라 그대로 두거나 고치면 됩니다.</p>` +
    // 축별 막대·추가 지표·변경량·누적 형평은 접힘 안에 — 늘 펼쳐 두면 종합을 본 뒤에도 여러 문단을 지나야 다음 칸이 나온다.
    `<details class="fair-detail" id="fairDetail"><summary>축별 점수 · 누적 형평 보기</summary>`;
  // 형평성 점수(한 숫자)의 구성 — 프로그램이 표를 고르고 다듬는 기준과 같은 숫자다(2026-11-24). 축 점수의 무게 평균을 위반 감점으로 나눈다.
  const one = f.one;
  if (one && Array.isArray(one.axes)) {
    html += `<ul class="fair-axes" id="fairOneAxes">` + one.axes.map(a => {
      const sc = a.score == null ? null : Math.round(a.score), cls = fairGradeClass(a.grade && a.grade.key);
      return `<li class="fair-axis" data-fair-score-axis="${escAttr(a.key)}"><div class="fair-axis-head"><span class="fair-axis-name">${esc(a.name)}${a.weight !== 1 ? ` <small>×${a.weight}</small>` : ""}</span><b class="${cls}">${sc == null ? "–" : sc}</b></div>` +
        `<div class="fair-bar"><i class="${cls}" style="width:${sc == null ? 0 : sc}%"></i></div><div class="fair-axis-text">${phraseLines(a.text || "", " · ")}</div></li>`;
    }).join("") + `</ul><p class="side-note" id="fairOnePenalty">${esc(one.penalty_text || "")}</p>` +
      `<p class="side-note">${esc(f.selection_note || "")}</p><p class="fair-sub-head"><b>항목별 세부</b> — 기준 달들과 견준 눈금(종합과는 다른 셈)</p>`;
  }
  html += `<ul class="fair-axes">`;
  for (const a of f.axes) {
    const sc = a.score == null ? null : Math.round(axisShown(a));
    const cls = fairGradeClass(a.grade && a.grade.key);
    const ea = feAxes && feAxes[a.key];
    const esc2 = ea && ea.score != null ? Math.round(axisShown(ea)) : null;
    html += `<li class="fair-axis" data-fair-axis="${escAttr(a.key)}" title="${escAttr(a.unit || "")}">` +
      `<div class="fair-axis-head"><span class="fair-axis-name">${esc(a.name)}${a.weight !== 1 ? ` <small>×${a.weight}</small>` : ""}</span><b class="${cls}">${sc == null ? "–" : sc}${esc2 != null && esc2 !== sc ? ` <span class="fair-edited-axis">→ ${esc2}</span>` : ""}</b></div>` +
      `<div class="fair-bar"><i class="${cls}" style="width:${sc == null ? 0 : sc}%"></i></div>` +
      `<div class="fair-axis-text">${phraseLines((ea && ea.text) || a.text || "", " · ")}</div></li>`;
  }
  html += `</ul>`;
  if (f.fatigue_text) html += `<div class="fair-change"><b>추가 지표</b><br>${phraseLines(f.fatigue_text, ", ")}</div>`;
  // 변경 최소성 — 재생성·적용이 고정 칸 밖에서 바꾼 칸 수(bridge가 직전 표와 대조). 첫 생성에는 없다.
  if (f.change_text) html += `<p class="fair-change" data-fair-change="${f.change ? f.change.cells : ""}">${esc(f.change_text)}</p>`;
  // 누적 형평성 — 연간근무표(입력②)를 올렸을 때만. 이번 달이 들쭉날쭉해도 누적이 고르면 괜찮고, 반대면 경고.
  const cu = f.cumulative;
  if (cu) {
    const ct = String(cu.text || ""), ck = ct.indexOf("): ");
    const cuHead = ck > 0 ? ct.slice(0, ck + 1) : ct, cuBody = ck > 0 ? splitTop(ct.slice(ck + 3), ", ") : [];
    html += `<div class="fair-cum" id="fairCum"><b>누적 형평</b> <span class="cum-head">${esc(cuHead)}</span>` +
      (cuBody.length ? `<ul class="note-lines cum-avg">${cuBody.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : "") +
      ((cu.items || []).length ? `<ul class="chip-list">${cu.items.map(t => `<li>${chipLine(t)}</li>`).join("")}</ul>`
        : `<p class="side-note">주말 3일·야간 2회 넘게 쏠린 사람 없음.</p>`) + `</div>`;
  } else {
    html += `<p class="side-note">입력②(연간근무표)를 올리면 누적 형평이 붙습니다.</p>`;
  }
  // 뜻·산식·선택 기준은 접힘 하나에 — 늘 펼쳐 두면 점수보다 글이 많아 아무것도 안 읽힌다
  // 점수의 뜻·견준 사람·가중치 조정은 화면에서 걷어냈다(사용자 2026-11-16 "출력 정보 많은데 다 필요한 거야?") —
  // 산식은 설명서 몫이고, 가중치를 바꿔도 표는 그대로라 파트장이 할 일이 없었다. 종합 점수는 엔진 기본 가중치로만 센다.
  html += `<p class="side-note">사람별 한 줄은 표에서 이름을 누르면 표 위에 나옵니다.</p></details></div>`;
  return html;
}

// 예전 '표시 점수 가중치'가 기기에 남긴 값 — 기능을 걷어냈으니 지운다(남겨 두면 아무도 못 지우는 찌꺼기다)
try { localStorage.removeItem("ns_fair_weights_v1"); } catch (e) { /* 지우지 못해도 읽는 곳이 없다 */ }
function renderBurdenSummary() {
  const people = ST.staff.filter(s => !s.is_partjang);
  if (!people.length) return "";
  const rows = people.map(s => {
    const row = ST.grid[s.id] || [];
    const b = burdenOf(s, row);
    const dCnt = row.filter(v => v === "D").length, eCnt = row.filter(v => v === "E").length;
    return { s, ...b, dCnt, eCnt };
  });
  // 주말: 같은 조건끼리 견주는 것이 정확하지만 화면은 단순하게 전체 평균과 견준다 —
  // 평균보다 2일 이상 많은 사람만 올린다(없으면 줄 자체를 안 그린다).
  const wkMean = rows.reduce((a, r) => a + r.weekend, 0) / rows.length;
  const wkTop = rows.filter(r => r.weekend - wkMean >= 2).sort((a, b) => b.weekend - a.weekend || a.s.id.localeCompare(b.s.id)).slice(0, 5);
  const wkLow = rows.filter(r => wkMean - r.weekend >= 2).sort((a, b) => a.weekend - b.weekend || a.s.id.localeCompare(b.s.id)).slice(0, 5);
  // 야간: 목표(4·6)와 다른 사람. 야간전담은 15일 고정이라 다르면 그 자체가 문제다.
  const nightOff = rows.filter(r => r.s.night_target != null && r.nights !== r.s.night_target)
    .sort((a, b) => Math.abs(b.nights - b.s.night_target) - Math.abs(a.nights - a.s.night_target) || a.s.id.localeCompare(b.s.id));
  // D·E 쏠림: D와 E를 둘 다 설 수 있는 사람 중 병동 비율에서 2회 넘게 벗어난 사람.
  const de = rows.filter(r => !r.s.is_nk && r.s.allowed.includes("D") && r.s.allowed.includes("E"));
  const totD = de.reduce((a, r) => a + r.dCnt, 0), tot = de.reduce((a, r) => a + r.dCnt + r.eCnt, 0);
  const ratio = tot ? totD / tot : 0;
  const deOff = de.map(r => ({ ...r, dev: r.dCnt - ratio * (r.dCnt + r.eCnt) }))
    .filter(r => Math.abs(r.dev) > 2).sort((a, b) => Math.abs(b.dev) - Math.abs(a.dev)).slice(0, 5);
  // 연속근무 상한 초과(필수 위반이기도 하다 — 위 위반 목록에도 뜨지만 여기서는 사람 단위로)
  const maxC = (ST.params_summary && ST.params_summary.max_consecutive_work) || 5;
  const runOver = rows.filter(r => r.maxRun > maxC).sort((a, b) => b.maxRun - a.maxRun);
  // 단독 고연차: 그 조에 Lv4+가 자기뿐인 횟수 — 고연차끼리 평균에서 2회 이상 많은 사람
  const soleCnt = {};
  const seniors = people.filter(s => s.level >= 4);
  for (const s of seniors) soleCnt[s.id] = 0;
  for (let d = 0; d < ST.num_days; d++) {
    for (const codes of [["D"], ["E"], ["N", "NK"]]) {
      const hi = seniors.filter(s => codes.includes((ST.grid[s.id] || [])[d]));
      if (hi.length === 1) soleCnt[hi[0].id]++;
    }
  }
  const soleMean = seniors.length ? Object.values(soleCnt).reduce((a, b) => a + b, 0) / seniors.length : 0;
  const soleTop = seniors.filter(s => soleCnt[s.id] - soleMean >= 2).sort((a, b) => soleCnt[b.id] - soleCnt[a.id]).slice(0, 5);
  // 지난달 대비(연간근무표가 있을 때) — 주말이 2일 이상 늘거나 야간이 늘어난 사람
  const prev = ST.prev_burden || {};
  const prevMonth = Object.values(prev)[0] && Object.values(prev)[0].month;
  const wkUp = rows.filter(r => prev[r.s.id] && r.weekend - prev[r.s.id].weekend >= 2)
    .sort((a, b) => (b.weekend - prev[b.s.id].weekend) - (a.weekend - prev[a.s.id].weekend)).slice(0, 6);
  const nightUp = rows.filter(r => prev[r.s.id] && r.nights - prev[r.s.id].nights >= 2)
    .sort((a, b) => (b.nights - prev[b.s.id].nights) - (a.nights - prev[a.s.id].nights)).slice(0, 6);
  // 이유가 분명한 것부터 — 목표와 다름·쏠림을 앞에, 지난달 대비 변화(사실일 뿐 과다 판정이 아니다)와 필수 목록에 이미 있는
  // 연속근무 초과를 뒤에 둔다. 세 가지까지만 펴 두고 나머지는 접는다(전부 볼 수 있다). 건수는 '사유 종류 수'다 — 사람 수가 아니다.
  const who = (id) => `<span class="who">${esc(id)}</span>`;
  const items = [];
  // 같은 조건끼리 한쪽이 주말·야간·근무일·피로 모두 더 선 쌍(엔진 fairscore.burden_view) — 맞바꿀 자리를 찾는 실마리다
  const pairs = (ST.fair && ST.fair.uneven_pairs) || [];
  if (pairs.length) items.push(`<li id="unevenPairs"><b>같은 조건인데 모두 더 선 사람</b>(주말·야간·근무일·피로 — 차이가 가장 큰 상대와)<span class="burden-who">${pairs.map(p => esc(p.text)).join("<br>")}${(ST.fair.uneven_pairs_n || 0) > pairs.length ? `<br>외 ${ST.fair.uneven_pairs_n - pairs.length}명` : ""}</span></li>`);
  if (nightOff.length) items.push(`<li><b>야간이 목표와 다름</b><span class="burden-who">${nightOff.slice(0, 6).map(r => `${who(r.s.id)} ${r.nights}/${r.s.night_target}`).join(", ")}${nightOff.length > 6 ? ` 외 ${nightOff.length - 6}명` : ""}</span></li>`);
  if (wkTop.length) items.push(`<li><b>주말 근무 많음</b>(평균 ${wkMean.toFixed(1)}일)<span class="burden-who">${wkTop.map(r => `${who(r.s.id)} ${r.weekend}일`).join(", ")}</span></li>`);
  if (deOff.length) items.push(`<li><b>D·E 쏠림</b>(병동 D 비율 ${(ratio * 100).toFixed(0)}%)<span class="burden-who">${deOff.map(r => `${who(r.s.id)} D${r.dCnt}·E${r.eCnt}`).join(", ")}</span></li>`);
  if (soleTop.length) items.push(`<li><b>고연차 단독 배치</b>(혼자 Lv4+인 조 — 고연차 평균 ${soleMean.toFixed(1)}회)<span class="burden-who">${soleTop.map(s => `${who(s.id)} ${soleCnt[s.id]}회`).join(", ")}</span></li>`);
  if (wkLow.length) items.push(`<li><b>주말 근무 적음</b><span class="burden-who">${wkLow.map(r => `${who(r.s.id)} ${r.weekend}일`).join(", ")}</span></li>`);
  if (wkUp.length) items.push(`<li><b>지난달(${esc(prevMonth)})보다 주말 2일 이상 늘어남</b><span class="burden-who">${wkUp.map(r => `${who(r.s.id)} ${prev[r.s.id].weekend}→${r.weekend}`).join(", ")}</span></li>`);
  if (nightUp.length) items.push(`<li><b>지난달보다 야간 2회 이상 늘어남</b><span class="burden-who">${nightUp.map(r => `${who(r.s.id)} ${prev[r.s.id].nights}→${r.nights}`).join(", ")}</span></li>`);
  if (runOver.length) items.push(`<li><b>연속근무 ${maxC}일 초과</b>(필수 위반 목록에도 있습니다)<span class="burden-who">${runOver.map(r => `${who(r.s.id)} ${r.maxRun}일`).join(", ")}</span></li>`);
  const SHOW = 3;
  const body = !items.length ? '<p class="side-note">주말·야간·D/E·연속근무 어느 쪽도 눈에 띄게 쏠린 사람이 없습니다.</p>'
    : `<ul class="burden-list">${items.slice(0, SHOW).join("")}</ul>` +
      (items.length > SHOW ? `<details class="burden-more" id="burdenMore"><summary>나머지 ${items.length - SHOW}가지 보기</summary><ul class="burden-list">${items.slice(SHOW).join("")}</ul></details>` : "");
  return `<div class="side-sec" id="burdenSec"><h3>조정 참고 <span class="count-badge">${items.length}가지</span></h3>${body}` +
    '<p class="side-note">평균이나 목표와 2일(회) 넘게 차이 나는 사람만 — 조정을 권하는 것이 아니라 볼 자리입니다. 숫자는 표 오른쪽 주말·연속·야간 열과 같습니다.</p></div>';
}

function renderPending() {
  const body = $("#pendingBody");
  if (!body) return;
  if (ST.pending.length === 0) {
    body.innerHTML = '<p class="hint" style="margin:0">표의 칸을 누르면 바꿀 수 있습니다.</p>';
    return;
  }
  let html = '<ul class="edit-list">';
  for (const key of ST.pending) {
    const i = key.lastIndexOf(":");
    const sid = key.slice(0, i), day = parseInt(key.slice(i + 1), 10);
    const cur = ST.grid[sid][day];
    html += `<li><span>${esc(sid)} ${day + 1}일 → <b>${esc(cur)}</b></span>` +
            `<button class="undo-edit" data-sid="${escAttr(sid)}" data-day="${day}">취소</button></li>`;
  }
  html += "</ul>";
  html += '<div id="feedbackBox"><p style="color:var(--sub);font-size:12px">피드백 확인 중...</p></div>';
  if (ST.night_stage) {
    // 야간만 보는 화면에서 고친 칸은 이미 '정해 둔 칸'으로 표에 보인다 — 여기서 따로 적용할 것이 없고, 표 위의
    // '나머지 자동 생성'이 그 칸들을 고정하고 빈칸을 짠다.
    html += '<div class="apply-warn"><p>고친 칸은 <b>정해 둔 칸</b>으로 표에 보입니다 — 표 위의 <b>나머지 자동 생성</b>을 누르면 그대로 두고 빈칸을 짭니다.</p></div>';
    html += '<div class="action-row"><button class="danger" onclick="discardAll()">전체 취소</button></div>';
    body.innerHTML = html;
    return;
  }
  // 고친 뒤의 두 갈래(사용자 2026-11-20). 예전엔 '재생성 적용' 하나뿐이라 한 칸만 바꾸려던 사람도 표 전체가 다시 짜였고,
  // "고친 칸만"은 엑셀로 받아 되올려야 했다. 무엇이 움직이는지를 단추마다 한 줄로 적는다 — 위의 목록(이 수정이 만드는 위반)이
  // 고르는 근거다.
  html += '<div class="apply-choice">' +
          '<button class="primary" id="applyOnlyBtn" onclick="applyOnly()">고친 칸만 바꾸기</button>' +
          '<p class="hint">다른 칸은 그대로 둡니다. 위 목록의 위반은 남아 빨강·노랑으로 보입니다.</p>' +
          '<button class="primary alt" id="applyRegenBtn" onclick="applyEdits()">위반 없게 재생성</button>' +
          '<p class="hint">고친 칸은 고정하고 <b>나머지를 전부 다시 짭니다</b> — 다른 사람 근무도 함께 움직입니다.</p>' +
          '</div>';
  html += '<div class="action-row"><button class="danger" onclick="discardAll()">전체 취소</button></div>';
  body.innerHTML = html;
}

async function refreshFeedback() {
  const box = $("#feedbackBox");
  if (!box) return;
  if (ST.pending.length === 0) { box.innerHTML = ""; return; }
  const fb = await api("/api/feedback", { method: "POST" });
  let html = "";
  if (fb.hard.length === 0 && fb.soft.length === 0) {
    // 야간만 보는 화면의 피드백은 야간에 관한 것만 온다(서버가 거른다) — 주간 인원은 '나머지 자동 생성'이 다시 짠다.
    html = ST.night_stage
      ? '<ul class="issue-list"><li class="none">야간에 관한 이상 없음 — 주간 근무는 \'나머지 자동 생성\'이 다시 짭니다.</li></ul>'
      : '<ul class="issue-list"><li class="none">관련 이상 없음 — 이 수정으로 새로 생기는 위반이 없습니다.</li></ul>';
  } else {
    html = '<ul class="issue-list">';
    for (const v of fb.hard) html += `<li class="hard">${esc(humanizeMsg(v.message))}${ruleTag(v.rule)}</li>`;
    for (const v of fb.soft) html += `<li class="soft">${esc(humanizeMsg(v.message))}${ruleTag(v.rule)}</li>`;
    html += "</ul>";
  }
  box.innerHTML = html;
}

window.discardAll = async function () {
  ST = await api("/api/discard", { method: "POST" });
  render({ keepScroll: true });
};

// '고친 칸만 바꾸기' — 재생성 없이 고친 칸만 넣고 고정한다. 남는 위반은 그대로 화면에 뜬다.
window.applyOnly = async function () {
  const n = (ST.pending || []).length;
  try {
    ST = await api("/api/apply_only", { method: "POST" });
    SWAP = null;
    render({ keepScroll: true });
    refreshFragile();
    const hard = (ST.report && ST.report.hard_count) || 0;
    showToast(`고친 ${n}칸만 바꿨습니다 — 다른 칸은 그대로입니다` + (hard ? ` · 필수 위반 ${hard}건이 남아 있습니다` : ""), !!hard);
  } catch (e) { /* 오류 문구는 api()가 띄웠다 */ }
};

window.applyEdits = async function () {
  showGenOverlay("수정 사항을 반영해 다시 계산하는 중입니다…", thoroughOn(), true);
  // 재생성도 같은 엔진을 같은 입력으로 돌리므로 빠듯하면 똑같이 오래 걸린다.
  if (lastStaffing && lastStaffing.level && lastStaffing.level !== "ok") {
    markGenOverlaySlow("인원이 빠듯해 평소보다 오래 걸립니다 — 다시 계산 중입니다…");
  }
  // 몇 칸이 실제로 움직였는지 세어 보여준다 — "한 칸 고쳤을 뿐"이라는 오해를
  // 눌러본 직후에 깨는 것이 사후에 표를 대조하는 것보다 훨씬 싸다.
  // 고친 칸(수정 대기)은 화면 표에 이미 들어가 있어 적용 전후 비교에서 안 잡힌다 — 그래서 예전엔
  // "0칸 바뀜"이 떠 적용이 안 된 줄 알았다(2026-10-31 검토 A-4). 고친 칸과 그 밖의 칸을 따로 센다.
  const before = ST.grid || {};
  const edited = new Set(ST.pending || []);
  try {
    ST = await api("/api/apply", genOpts());
    SWAP = null;
    refreshFragile();
    let moved = 0;
    for (const sid in ST.grid) {
      const a = before[sid];
      if (!a) continue;
      const b = ST.grid[sid];
      for (let i = 0; i < b.length; i++) if (a[i] !== b[i] && !edited.has(`${sid}:${i}`)) moved++;
    }
    render({ keepScroll: true });
    showToast(`고친 ${edited.size}칸 반영, 다른 칸 ${moved}개 바뀜 — ${ST.round}회차(이 입력으로 ${ST.round}번째 짠 표)`);
  } catch (e) {
  } finally {
    hideGenOverlay();
  }
};
