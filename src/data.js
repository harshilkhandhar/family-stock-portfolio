export const starterData = {
  members: [
    { id: "m1", name: "Father" },
    { id: "m2", name: "Mother" },
    { id: "m3", name: "Me" },
    { id: "m4", name: "Brother" }
  ],
  transactions: [
    { id: "t1", memberId: "m1", symbol: "RELIANCE", company: "Reliance Industries", exchange: "NSE", quantity: 10, buyPrice: 1200, date: "2026-01-10" },
    { id: "t2", memberId: "m1", symbol: "RELIANCE", company: "Reliance Industries", exchange: "NSE", quantity: 10, buyPrice: 1300, date: "2026-02-10" },
    { id: "t3", memberId: "m2", symbol: "TCS", company: "Tata Consultancy Services", exchange: "NSE", quantity: 5, buyPrice: 3200, date: "2026-02-15" },
    { id: "t4", memberId: "m3", symbol: "HDFCBANK", company: "HDFC Bank", exchange: "NSE", quantity: 8, buyPrice: 1500, date: "2026-03-02" }
  ],
  prices: {
    "NSE:RELIANCE": 1450,
    "NSE:TCS": 3500,
    "NSE:HDFCBANK": 1680
  },
  updatedAt: null
};
