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
    const hero=add("header","");hero.className="lumen-hero";
    const intro=add("div","",hero);
    add("p","REQUIRED BOARD ACTION · 2027",intro).className="eyebrow";
    add("h2","2027 Organizational Restructuring",intro);
    add("p","Lumen · Board decision center",intro).className="lumen-muted";
    const due=add("div","",hero);due.className="lumen-deadline";
    add("small","RESPONSE DEADLINE",due);add("strong","January 30, 2027",due);add("small","11:59 PM Central Time",due);
    const summary=add("div","");summary.className="lumen-summary";
    add("h3","What the proposal changes",summary);
    const changes=add("div","",summary);changes.className="lumen-changes";
    for(const [title,body] of [["Lumen","Umbrella organization and revised governance and bylaws."],["The Prayer Project","Continues as a dedicated prayer wall."],["Beacon Scholars","Moves under Lumen alongside other applicable initiatives."],["Board leadership","Continuing eligible directors participate in a subsequent leadership election if restructuring is duly authorized."]]){
      const item=add("div","",changes);add("strong",title,item);add("p",body,item);
    }
    const notices=add("section","");notices.className="lumen-summary";
    notices.setAttribute("aria-labelledby","lumen-required-notices-heading");
    add("p","MANDATORY DIRECTOR NOTICES · REQUIRED READING",notices).className="lumen-pending";
    add("h3","Governance and transition obligations",notices).id="lumen-required-notices-heading";
    const noticeGrid=add("div","",notices);noticeGrid.className="lumen-changes";
    for(const [title,body] of [
      ["01 · Required responses","Eligible directors must submit the restructuring ballot, and all current directors must submit a separate continued-service decision, by January 30, 2027 at 11:59 PM Central Time. An opposing vote, abstention or nonresponse does not constitute resignation. If you cannot submit, contact the Founder promptly for an authorized alternative."],
      ["02 · Subsequent leadership election","If the restructuring receives the necessary authorization, continuing eligible directors must participate in a separate leadership election. Existing titles do not automatically transfer. Election offices, nominations, procedure and deadline will be communicated separately; no election date has been established."],
      ["03 · Authority and separate approvals","The initial ballot concerns proceeding with the restructuring. It does not itself adopt proposed bylaws, amend the legal name, appoint leaders or establish new executive powers. Existing governing instruments remain controlling until duly changed; required approvals, filings and effective dates must be documented separately."],
      ["04 · Confidentiality and records","Protect Board deliberations, individual responses, applicant and reference information, and organizational records. Retain authorized records, disclose relevant conflicts of interest and follow applicable recusal procedures. Confidentiality does not restrict lawful reporting or legitimate oversight."],
      ["05 · Program continuity","The proposed Lumen Foundation umbrella retains The Prayer Project as its prayer-wall initiative and Beacon Scholars as a distinct educational initiative. Preserve current commitments, selection integrity and applicant confidentiality. Beacon references remain due January 15, 2027, subject to authorized individual exceptions."],
      ["06 · Volunteer service and handover","Board, executive, staff and other roles remain unpaid volunteer service until further notice. Resignations require administrative follow-through and documented effective dates. Continue authorized duties and protect records until any approved handover or access change takes effect."]
    ]){
      const item=add("div","",noticeGrid);add("strong",title,item);add("p",body,item);
    }
    add("p","These notices are required reading, not additional ballots or acknowledgments. The two decision cards below remain the only current portal submissions for this restructuring.",notices).className="lumen-note";
    const progress=add("div","");progress.className="lumen-progress";progress.setAttribute("role","status");
    const decisions=add("div","");decisions.className="lumen-decisions";
    let completed=0, required=0;
    const updateProgress=()=>{progress.textContent=completed+" of "+required+" required decisions recorded";progress.dataset.complete=String(completed===required&&required>0);};
    add("p","Your vote and membership decision are independent. Opposition, abstention or nonresponse does not constitute resignation. Contact the Founder directly with questions. Submitted decisions are permanent in this portal.").className="lumen-note";
    const voter = p.votingStatus === "eligible" && hasPermission(p,"votes.cast");
    const founder = p.root === true && p.systemRole === "founder_director";
    const configs = [
      ["lumen2027Votes","Restructuring vote",["approve","oppose","abstain"],voter],
      ["lumen2027Membership","Board membership decision",["continue","resign"],true]
    ];
    for (const [name,title,choices,eligible] of configs) {
      const section=add("section","",decisions);section.className="lumen-decision";
      const heading=add("div","",section);heading.className="lumen-card-heading";
      add("span",name==="lumen2027Votes"?"01":"02",heading).className="lumen-number";
      add("h3",title,heading);
      add("p",name==="lumen2027Votes"?"Cast your formal vote on the proposed transition.":"Indicate whether you wish to remain on the Board.",section).className="lumen-muted";
      if (!eligible) { add("p","Your current profile is not eligible to cast this vote. Contact the Founder if this is incorrect.",section); continue; }
      required++;updateProgress();
      const ref = doc(db,name,user.uid);
      const existing = await getDoc(ref);
      if (run !== generation) return;
      if (existing.exists()) {
        completed++;updateProgress();
        const receipt=add("div","",section);receipt.className="lumen-receipt";
        add("span","✓  DECISION RECORDED",receipt);
        add("strong",labels[existing.data().choice]||"Recorded",receipt);
        const stamp=existing.data().submittedAt?.toDate?.();
        if(stamp)add("small",new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Chicago"}).format(stamp)+" CT",receipt);
        add("small","Locked · No further action required",receipt);continue;
      }
      if (Date.now() >= deadline) { add("p","Deadline passed — no response recorded.",section); continue; }
      add("span","ACTION REQUIRED",section).className="lumen-pending";
      const form = add("form","",section); form.className="admin-form compact-form";
      const id = name+"-choice";
      const group=add("fieldset","",form);group.className="lumen-options";
      add("legend","Select your decision",group);
      const descriptions={approve:"Support the proposed restructuring.",oppose:"Vote against the proposal.",abstain:"Record participation without taking a side.",continue:"Remain on the Board and participate in the subsequent leadership election if the restructuring is duly authorized.",resign:"Submit formal notice of voluntary resignation."};
      for(const choice of choices){
        const option=add("label","",group);option.className="lumen-option";
        const radio=add("input","",option);radio.type="radio";radio.name=id;radio.value=choice;radio.required=true;
        const copy=add("span","",option);add("strong",labels[choice],copy);add("small",descriptions[choice],copy);
      }
      const button=add("button",name==="lumen2027Votes"?"Submit vote":"Submit membership decision",form);button.type="submit";button.className="primary-button lumen-submit";
      const status=add("p","",form);status.setAttribute("role","status");
      form.addEventListener("submit",async event=>{
        event.preventDefault();
        const choice=form.querySelector("input:checked")?.value;
        if (!choices.includes(choice) || auth.currentUser?.uid!==user.uid || Date.now()>=deadline) return;
        const message=choice==="resign" ? "I voluntarily submit my resignation from the Board of Directors. This notice will be recorded for administrative processing; my account will not be deleted automatically. Confirm submission?" : "Confirm "+labels[choice]+"? This submission cannot be changed in the portal.";
        if (!window.confirm(message)) return;
        button.disabled=true; group.disabled=true;
        try {
          await setDoc(ref,{choice,submittedAt:serverTimestamp()});
          if (run===generation) await render(user);
        } catch(error) {
          if (run===generation) { status.textContent="Submission not confirmed. Refresh to check whether it was recorded, or contact the Founder. "+(error.code||"");button.disabled=false;group.disabled=false; }
        }
      });
    }
    if (!founder || run!==generation) return;
    const admin=add("section","");admin.className="lumen-admin";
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
        const metrics=add("div","",results);metrics.className="lumen-metrics";
        for(const key of Object.keys(counts)){const metric=add("div","",metrics);add("strong",String(counts[key]),metric);add("span",labels[key],metric);}
        const scroll=add("div","",results);scroll.className="lumen-table-wrap";
        const table=add("table","",scroll);table.className="lumen-table";
        const head=add("thead","",table);const hr=add("tr","",head);
        for(const col of ["Director","Restructuring vote","Membership decision"])add("th",col,hr).scope="col";
        const list=add("tbody","",table);
        for(const uid of ids){
          const person=names.get(uid);
          const eligible=person?.votingStatus==="eligible"&&hasPermission(person,"votes.cast");
          const vote=v.get(uid), member=m.get(uid);
          const row=add("tr","",list);
          add("th",person?.fullName||uid,row).scope="row";
          add("td",labels[vote?.choice]||(eligible?"Pending":"Not eligible"),row);
          add("td",labels[member?.choice]||"Pending",row);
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
