// hooks/useOpportunities.js
// TODO: Replace with GET /api/opportunities when backend is ready

const opportunities = [
  { id: 1, company: "PayPal", role: "PM Intern", type: "Internship", status: "Assessment", action: "Complete HackerEarth test", deadline: "Jun 16", urgent: true, platform: "Internshala", appliedDate: "Jun 10" },
  { id: 2, company: "Google", role: "SWE Intern", type: "Internship", status: "Interview", action: "Prepare DSA round 2", deadline: "Jun 20", urgent: false, platform: "Company Portal", appliedDate: "Jun 5" },
  { id: 3, company: "Amazon", role: "ML Intern", type: "Internship", status: "Applied", action: "Waiting for update", deadline: "—", urgent: false, platform: "LinkedIn", appliedDate: "Jun 8" },
  { id: 4, company: "Unstop Buildathon", role: "Team Lead", type: "Hackathon", status: "Applied", action: "Waiting", deadline: "Jun 25", urgent: false, platform: "Unstop", appliedDate: "Jun 12" },
  { id: 5, company: "Razorpay", role: "Backend Intern", type: "Internship", status: "Assessment", action: "Pending HireVue", deadline: "Jun 19", urgent: false, platform: "Foundit", appliedDate: "Jun 9" },
  { id: 6, company: "Zomato", role: "Product Intern", type: "Internship", status: "Offer", action: "Accept by Jun 18", deadline: "Jun 18", urgent: false, platform: "LinkedIn", appliedDate: "Jun 1" },
]

export function useOpportunities() {
  return { opportunities }
}
