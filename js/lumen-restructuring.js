import { auth, db } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.17.1/firebase-auth.js";
import { doc, getDoc, collection, getDocs, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.17.1/firebase-firestore.js";
import { hasPermission } from "./permissions.js";

const panel = document.getElementById("lumen-restructuring");
const deadline = Date.parse("2027-01-31T06:00:00Z");
const current = p => p?.accountStatus === "active" && ["interim","confirmed","leave_of_absence"].includes(p.boardStatus);
const labels = {approve:"Approve",oppose:"Oppose",abstain:"Abstain",continue:"Continue serving",resign:"Voluntarily resign"};
let generation = 0;
function add(tag, text, parent=panel) {
  const el = document.createElement(tag); el.textContent = text; parent.append(el); return el;
}
async function render(user) {
  const run = ++generation;
  panel.hidden = true; panel.replaceChildren();
  if (!user) return;
  try {
    const snap = await getDoc(doc(db,"directors",user.uid));
    const p = snap.data();
    if (run !== generation || !current(p)) return;
    panel.hidden = false;
    add("p","REQUIRED BOARD ACTION").className="eyebrow";
    add("h2","2027 Organizational Restructuring");
    add("p","Decision deadline: January 30, 2027, 11:59 PM Central Time.");
    add("p","The proposal establishes Lumen as the umbrella organization, restructures governance and bylaws, retains The Prayer Project as a prayer wall, and moves Beacon Scholars and other applicable initiatives under Lumen. Directors continuing service will be expected to participate in a subsequent vote to determine leadership positions.");
    add("p","Your vote and membership decision are independent. Opposition does not constitute resignation. Contact the Founder directly to discuss the proposal or ask questions. Submitting a choice creates a permanent record; review it carefully.");
    const voter = p.votingStatus === "eligible" && hasPermission(p,"votes.cast");
    const founder = p.root === true && p.systemRole === "founder_director";
    const configs = [
      ["lumen2027Votes","Restructuring vote",["approve","oppose","abstain"],voter],
      ["lumen2027Membership","Board membership decision",["continue","resign"],true]
    ];
    for (const [name,title,choices,eligible] of configs) {
      const section = add("section",""); section.style.marginTop="1.25rem";
      add("h3",title,section);
      if (!eligible) { add("p","Your current profile is not eligible to cast this vote. Contact the Founder if this is incorrect.",section); continue; }
      const ref = doc(db,name,user.uid);
      const existing = await getDoc(ref);
      if (run !== generation) return;
      if (existing.exists()) {
        add("p","Recorded: "+labels[existing.data().choice],section); continue;
      }
      if (Date.now() >= deadline) { add("p","Deadline passed — no response recorded.",section); continue; }
      add("p","Response required — pending.",section);
      const form = add("form","",section); form.className="admin-form compact-form";
      const id = name+"-choice";
      const label = add("label","Select your decision",form); label.htmlFor=id;
      const select = add("select","",form); select.id=id; select.required=true;
      const empty = add("option","Choose an option",select); empty.value="";
      for (const choice of choices) { const o=add("option",labels[choice],select);o.value=choice; }
      const button=add("button","Submit decision",form);button.type="submit";button.className="primary-button";
      const status=add("p","",form);status.setAttribute("role","status");
      form.addEventListener("submit",async event=>{
        event.preventDefault();
        const choice=select.value;
        if (!choices.includes(choice) || auth.currentUser?.uid!==user.uid || Date.now()>=deadline) return;
        const message=choice==="resign" ? "I voluntarily submit my resignation from the Board of Directors. This notice will be recorded for administrative processing; my account will not be deleted automatically. Confirm submission?" : "Confirm "+labels[choice]+"? This submission cannot be changed in the portal.";
        if (!window.confirm(message)) return;
        button.disabled=true; select.disabled=true;
        try {
          await setDoc(ref,{choice,submittedAt:serverTimestamp()});
          if (run===generation) await render(user);
        } catch(error) {
          if (run===generation) { status.textContent="Submission not confirmed. Refresh to check whether it was recorded, or contact the Founder. "+(error.code||"");button.disabled=false;select.disabled=false; }
        }
      });
    }
    if (!founder || run!==generation) return;
    const admin=add("section","");admin.style.marginTop="1.5rem";
    add("h3","Founder — response register",admin);
    add("p","Individual responses are visible to the Founder only. Resignation notices require administrative follow-through; no membership or account is automatically revoked.",admin);
    const refresh=add("button","Load / refresh response register",admin);refresh.type="button";refresh.className="secondary-button";
    const results=add("div","",admin);results.setAttribute("role","status");
    refresh.addEventListener("click",async()=>{
      refresh.disabled=true;results.textContent="Loading…";
      try {
        const [roster,votes,membership]=await Promise.all(["directors","lumen2027Votes","lumen2027Membership"].map(n=>getDocs(collection(db,n))));
        if(run!==generation)return;
        const v=new Map(votes.docs.map(d=>[d.id,d.data()]));
        const m=new Map(membership.docs.map(d=>[d.id,d.data()]));
        results.replaceChildren();
        const ids=new Set([...roster.docs.filter(d=>current(d.data())).map(d=>d.id),...v.keys(),...m.keys()]);
        const names=new Map(roster.docs.map(d=>[d.id,d.data()]));
        const counts={approve:0,oppose:0,abstain:0,continue:0,resign:0};
        for(const record of [...v.values(),...m.values()]) if(record.choice in counts)counts[record.choice]++;
        add("p","Approve: "+counts.approve+" · Oppose: "+counts.oppose+" · Abstain: "+counts.abstain+" · Continue: "+counts.continue+" · Resign: "+counts.resign,results);
        const list=add("ul","",results);
        for(const uid of ids){
          const person=names.get(uid);
          const eligible=person?.votingStatus==="eligible"&&hasPermission(person,"votes.cast");
          const vote=v.get(uid), member=m.get(uid);
          add("li",(person?.fullName||uid)+" — Vote: "+(labels[vote?.choice]||(eligible?"Pending":"Not eligible"))+"; Membership: "+(labels[member?.choice]||"Pending"),list);
        }
        add("p","These are recorded response totals, not a certified finding of adoption. Apply the governing bylaws and quorum requirements separately.",results);
      }catch(e){results.textContent="Unable to load register: "+(e.code||"unknown error");}finally{refresh.disabled=false;}
    });
  } catch(error) {
    if(run!==generation)return;
    panel.hidden=false;panel.replaceChildren();add("p","Restructuring decisions unavailable. Please contact the Founder or refresh after the portal update. "+(error.code||""));
  }
}
onAuthStateChanged(auth,render);
