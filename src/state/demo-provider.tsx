"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from "react";
import { CheckCircle2, CircleAlert, Info, X } from "lucide-react";
import {
  calculateQuoteTotals,
  proposalDecisionSummary,
  type CustomerDecision,
  type InspectionItem,
  type InspectionResult,
  type OperationalStatus,
  type PaymentStatus,
  type ProposalItem,
} from "@/lib/domain";
import { initialInspectionItems, initialProposalItems } from "@/lib/fixtures";

type ToastKind = "success" | "error" | "info";

interface ToastMessage {
  id: number;
  kind: ToastKind;
  message: string;
}

interface DemoState {
  operationalStatus: OperationalStatus;
  paymentStatus: PaymentStatus;
  paidMinor: number;
  estimateSent: boolean;
  approvalSubmitted: boolean;
  approvalOutcome: "none" | "approved" | "revision";
  proposalRevisionOpen: boolean;
  proposalItems: ProposalItem[];
  inspectionItems: InspectionItem[];
  technicianNote: string;
  toast: ToastMessage | null;
}

type Action =
  | { type: "toast"; toast: ToastMessage }
  | { type: "dismiss-toast"; id: number }
  | { type: "set-proposal-included"; id: string; included: boolean }
  | { type: "set-customer-decision"; id: string; decision: CustomerDecision }
  | { type: "send-estimate" }
  | { type: "begin-proposal-revision" }
  | { type: "submit-approval"; outcome: "approved" | "revision" }
  | { type: "resend-estimate" }
  | { type: "start-work" }
  | { type: "mark-waiting-for-parts" }
  | { type: "record-payment"; paidMinor: number }
  | { type: "mark-ready" }
  | { type: "complete-work-order" }
  | { type: "set-inspection-result"; id: string; result: InspectionResult }
  | { type: "set-inspection-note"; id: string; note: string }
  | { type: "set-technician-note"; note: string }
  | { type: "complete-inspection" };

const initialState: DemoState = {
  operationalStatus: "Onay bekliyor",
  paymentStatus: "Ödenmedi",
  paidMinor: 0,
  estimateSent: true,
  approvalSubmitted: false,
  approvalOutcome: "none",
  proposalRevisionOpen: false,
  proposalItems: initialProposalItems,
  inspectionItems: initialInspectionItems,
  technicianNote: "Ön fren balatalarında aşınma ve disk yüzeyinde iz tespit edildi.",
  toast: null,
};

function reducer(state: DemoState, action: Action): DemoState {
  switch (action.type) {
    case "toast":
      return { ...state, toast: action.toast };
    case "dismiss-toast":
      return state.toast?.id === action.id ? { ...state, toast: null } : state;
    case "set-proposal-included":
      return {
        ...state,
        estimateSent: false,
        approvalSubmitted: false,
        approvalOutcome: "none",
        proposalRevisionOpen: true,
        proposalItems: state.proposalItems.map((item) =>
          item.id === action.id
            ? { ...item, proposalIncluded: action.included, customerDecision: "undecided" }
            : item,
        ),
      };
    case "set-customer-decision":
      return {
        ...state,
        proposalItems: state.proposalItems.map((item) =>
          item.id === action.id ? { ...item, customerDecision: action.decision } : item,
        ),
      };
    case "send-estimate":
      return { ...state, estimateSent: true, approvalSubmitted: false, approvalOutcome: "none", proposalRevisionOpen: false };
    case "begin-proposal-revision":
      return {
        ...state,
        estimateSent: false,
        approvalSubmitted: false,
        approvalOutcome: "none",
        proposalRevisionOpen: true,
        proposalItems: state.proposalItems.map((item) => ({ ...item, customerDecision: "undecided" })),
      };
    case "submit-approval":
      return { ...state, approvalSubmitted: true, approvalOutcome: action.outcome };
    case "resend-estimate":
      return {
        ...state,
        estimateSent: true,
        approvalSubmitted: false,
        approvalOutcome: "none",
        proposalRevisionOpen: false,
        proposalItems: state.proposalItems.map((item) => ({ ...item, customerDecision: "undecided" })),
      };
    case "start-work":
      return { ...state, operationalStatus: "İşlemde" };
    case "mark-waiting-for-parts":
      return { ...state, operationalStatus: "Parça bekleniyor" };
    case "record-payment":
      return { ...state, paymentStatus: "Ödendi", paidMinor: action.paidMinor };
    case "mark-ready":
      return { ...state, operationalStatus: "Teslime hazır" };
    case "complete-work-order":
      return { ...state, operationalStatus: "Tamamlandı" };
    case "set-inspection-result":
      return {
        ...state,
        inspectionItems: state.inspectionItems.map((item) =>
          item.id === action.id ? { ...item, result: action.result } : item,
        ),
      };
    case "set-inspection-note":
      return {
        ...state,
        inspectionItems: state.inspectionItems.map((item) =>
          item.id === action.id ? { ...item, note: action.note } : item,
        ),
      };
    case "set-technician-note":
      return { ...state, technicianNote: action.note };
    case "complete-inspection":
      return { ...state, operationalStatus: "Onay bekliyor" };
    default:
      return state;
  }
}

interface DemoContextValue extends DemoState {
  totals: ReturnType<typeof calculateQuoteTotals>;
  decisions: ReturnType<typeof proposalDecisionSummary>;
  notify: (message: string, kind?: ToastKind) => void;
  setProposalIncluded: (id: string, included: boolean) => void;
  setCustomerDecision: (id: string, decision: CustomerDecision) => void;
  sendEstimate: () => void;
  canEditProposal: boolean;
  beginProposalRevision: () => void;
  submitApproval: () => boolean;
  resendEstimate: () => void;
  startWork: () => void;
  recordPayment: () => void;
  markReady: () => void;
  setInspectionResult: (id: string, result: InspectionResult) => void;
  setInspectionNote: (id: string, note: string) => void;
  setTechnicianNote: (note: string) => void;
  completeInspection: () => void;
  markWaitingForParts: () => void;
  resumeWork: () => void;
  completeWorkOrder: () => void;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const notify = useCallback((message: string, kind: ToastKind = "success") => {
    const id = Date.now();
    if (timerRef.current) clearTimeout(timerRef.current);
    dispatch({ type: "toast", toast: { id, message, kind } });
    timerRef.current = setTimeout(() => dispatch({ type: "dismiss-toast", id }), 3200);
  }, []);

  const totals = useMemo(() => calculateQuoteTotals(state.proposalItems), [state.proposalItems]);
  const decisions = useMemo(() => proposalDecisionSummary(state.proposalItems), [state.proposalItems]);
  const canEditProposal = state.operationalStatus === "Onay bekliyor"
    && state.paidMinor === 0
    && (!state.approvalSubmitted || state.approvalOutcome === "revision" || state.proposalRevisionOpen);

  const value = useMemo<DemoContextValue>(() => ({
    ...state,
    totals,
    decisions,
    notify,
    canEditProposal,
    setProposalIncluded: (id, included) => {
      if (!canEditProposal) {
        notify("Onaylanmış teklif için önce bir revizyon oluşturun. İşlem veya ödeme sonrası kapsam değiştirilemez.", "error");
        return;
      }
      const changedAfterSend = state.estimateSent;
      dispatch({ type: "set-proposal-included", id, included });
      notify(changedAfterSend ? "Teklif güncellendi. Müşteriye yeniden göndermeniz gerekir." : "Teklif kalemi güncellendi.", "info");
    },
    setCustomerDecision: (id, decision) => {
      if (!state.estimateSent || state.approvalSubmitted) return;
      dispatch({ type: "set-customer-decision", id, decision });
    },
    sendEstimate: () => {
      if (decisions.included.length === 0) {
        notify("Göndermek için en az bir teklif kalemi seçin.", "error");
        return;
      }
      dispatch({ type: "send-estimate" });
      notify("Teklif müşteriye gönderildi.");
    },
    beginProposalRevision: () => {
      if (state.paidMinor > 0 || state.operationalStatus !== "Onay bekliyor") {
        notify("İşlem veya ödeme başladıktan sonra teklif revizyonu bu MVP'de desteklenmiyor.", "error");
        return;
      }
      if (state.approvalOutcome !== "approved") {
        notify("Revizyon yalnızca onaylanmış bir teklif için oluşturulabilir.", "error");
        return;
      }
      dispatch({ type: "begin-proposal-revision" });
      notify("Teklif revizyon için açıldı. Değişiklikten sonra yeniden gönderin.", "info");
    },
    submitApproval: () => {
      if (!state.estimateSent) {
        notify("Teklif henüz servis tarafından gönderilmedi.", "error");
        return false;
      }
      if (decisions.undecided.length > 0) {
        notify("Göndermeden önce her teklif kalemi için karar verin.", "error");
        return false;
      }
      if (decisions.approved.length === 0) {
        notify("İş emri revizyon için servise iletildi.", "info");
        dispatch({ type: "submit-approval", outcome: "revision" });
        return true;
      }
      const outcome = decisions.declined.length > 0 ? "revision" : "approved";
      dispatch({ type: "submit-approval", outcome });
      notify(outcome === "approved" ? "Onayınız servise iletildi." : "Kararınız servise iletildi. Teklif revize edilecek.");
      return true;
    },
    resendEstimate: () => {
      dispatch({ type: "resend-estimate" });
      notify("Revize teklif yeniden gönderildi.");
    },
    startWork: () => {
      if (state.approvalOutcome !== "approved") {
        notify("Onarıma başlamak için teklifin tamamının onaylanması gerekir.", "error");
        return;
      }
      if (state.operationalStatus !== "Onay bekliyor") {
        notify("İş emri mevcut aşamasında yeniden başlatılamaz.", "error");
        return;
      }
      dispatch({ type: "start-work" });
      notify("İşleme başlandı.");
    },
    recordPayment: () => {
      if (state.approvalOutcome !== "approved") {
        notify("Ödemeyi kaydetmeden önce teklifin onaylanması gerekir.", "error");
        return;
      }
      if (state.paymentStatus === "Ödendi") {
        notify("Bu fatura zaten tamamen ödendi.", "info");
        return;
      }
      dispatch({ type: "record-payment", paidMinor: totals.totalMinor });
      notify("Ödeme kaydedildi.");
    },
    markReady: () => {
      if (state.operationalStatus !== "İşlemde") {
        notify("Teslime hazır durumu yalnızca işlemdeki iş emrine uygulanabilir.", "error");
        return;
      }
      dispatch({ type: "mark-ready" });
      notify("Araç teslime hazır olarak işaretlendi.");
    },
    setInspectionResult: (id, result) => dispatch({ type: "set-inspection-result", id, result }),
    setInspectionNote: (id, note) => dispatch({ type: "set-inspection-note", id, note }),
    setTechnicianNote: (note) => dispatch({ type: "set-technician-note", note }),
    completeInspection: () => {
      if (state.operationalStatus === "Onay bekliyor") {
        notify("Kontrol bulguları kaydedildi. Teklif müşteri onayı aşamasında.");
        return;
      }
      if (state.operationalStatus !== "Kontrol ediliyor" && state.operationalStatus !== "Araç kabul edildi") {
        notify("Kontrol zaten tamamlandı; iş emri mevcut aşamasında korunuyor.", "info");
        return;
      }
      dispatch({ type: "complete-inspection" });
      notify("Kontrol tamamlandı ve teklif aşamasına aktarıldı.");
    },
    markWaitingForParts: () => {
      if (state.operationalStatus !== "İşlemde") {
        notify("Parça bekleme durumu yalnızca işlemdeki iş emrine uygulanabilir.", "error");
        return;
      }
      dispatch({ type: "mark-waiting-for-parts" });
      notify("İş emri parça bekliyor olarak işaretlendi.");
    },
    resumeWork: () => {
      if (state.operationalStatus !== "Parça bekleniyor") {
        notify("Bu iş emri parça bekleme durumunda değil.", "error");
        return;
      }
      dispatch({ type: "start-work" });
      notify("Parça geldi, işleme devam ediliyor.");
    },
    completeWorkOrder: () => {
      if (state.operationalStatus !== "Teslime hazır") {
        notify("İş emri teslim aşamasına hazır değil.", "error");
        return;
      }
      dispatch({ type: "complete-work-order" });
      notify("İş emri tamamlandı.");
    },
  }), [canEditProposal, decisions, notify, state, totals]);

  return (
    <DemoContext.Provider value={value}>
      {children}
      <ToastHost toast={state.toast} dismiss={(id) => dispatch({ type: "dismiss-toast", id })} />
    </DemoContext.Provider>
  );
}

function ToastHost({ toast, dismiss }: { toast: ToastMessage | null; dismiss: (id: number) => void }) {
  if (!toast) return null;
  const Icon = toast.kind === "success" ? CheckCircle2 : toast.kind === "error" ? CircleAlert : Info;
  return (
    <div className={`toast toast--${toast.kind}`} role="status" aria-live="polite">
      <Icon size={18} aria-hidden="true" />
      <span>{toast.message}</span>
      <button type="button" className="icon-button icon-button--quiet" aria-label="Bildirimi kapat" onClick={() => dismiss(toast.id)}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export function useDemo() {
  const context = useContext(DemoContext);
  if (!context) throw new Error("useDemo must be used within DemoProvider");
  return context;
}
