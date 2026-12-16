
import { useEffect, useState } from "react";
import { apiRequest } from "./lib/api";

type Invoice = {
  document_id: number;
  filename: string;
  stored_filename: string;
  document_type: string;
  status: string;
  decision: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  invoice_number: string | null;
  vendor_name: string | null;
  total_amount: number | null;
  currency: string | null;
  uploaded_at: string;
};

type GLAccount = {
  code: string;
  name: string;
  description: string;
};

const GL_ACCOUNTS: GLAccount[] = [
  { code: "6000", name: "Office Supplies", description: "Stationery and general office materials" },
  { code: "6100", name: "Repairs and Maintenance", description: "Building repairs and equipment maintenance" },
  { code: "6200", name: "Cleaning Supplies", description: "Cleaning materials and janitorial supplies" },
  { code: "6300", name: "Utilities", description: "Electricity, water and other utilities" },
  { code: "6400", name: "Travel and Transport", description: "Business travel and transport expenses" },
  { code: "6500", name: "Fuel", description: "Fuel and vehicle running expenses" },
  { code: "6600", name: "IT and Software", description: "Software subscriptions and IT equipment" },
  { code: "6700", name: "Professional Services", description: "External consultancy and professional fees" },
  { code: "6800", name: "Staff Expenses", description: "Employee-related business expenses" },
];

type Check = {
  check: string;
  status: string;
  expected_vat?: number;
  actual_vat?: number;
  expected_total?: number;
  actual_total?: number;
  difference?: number;
};

type ValidationWarning = {
  check: string;
  status: string;
  message?: string;
  existing_document_id?: number;
  [key: string]: unknown;
};

type InvoiceDetails = {
  document_id: number;
  filename: string;
  document_type: string;
  status: string;
  decision: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  uploaded_at: string;
  extraction: {
    vendor_name: string;
    supplier_vat_number: string;
    customer_name: string;
    customer_vat_number: string;
    invoice_number: string;
    invoice_date: string;
    due_date: string;
    currency: string;
    subtotal: number;
    vat_rate: number;
    vat_amount: number;
    total_amount: number;
    source: string;
  };
  validation: {
    overall_status: string;
    can_proceed: boolean;
    errors: { check: string; status: string; [key: string]: unknown }[];
    warnings: ValidationWarning[];
    financial: {
      overall_status: string;
      checks: Check[];
    };
    invoice_details: {
      overall_status: string;
      checks: Check[];
    };
  };
  approval: {
    eligible: boolean;
    status: string;
    gl_account?: {
      check: string;
      status: string;
      message: string;
      selected_account: GLAccount | null;
    };
    reasons: string[];
  };
};

type UploadResponse = {
  document_id: number;
  filename: string;
  status: string;
  duplicate_detected: boolean;
  duplicate_of_document_id: number | null;
  validation: {
    warnings: ValidationWarning[];
  };
  extraction: {
    vendor_name: string;
    invoice_number: string;
    total_amount: number;
    currency: string;
  };
};

type GLAccountResponse = {
  document_id: number;
  approval: InvoiceDetails["approval"];
};

type DecisionResponse = {
  message: string;
  document_id: number;
  decision: string;
  reviewed_by: string;
  reviewed_at: string;
  rejection_reason?: string | null;
};

function formatAmount(amount: number | null, currency: string | null) {
  if (amount == null) return "—";

  return `${currency ?? ""} ${amount.toLocaleString("en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`.trim();
}

function formatDate(value: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();

  const tone =
    normalized.includes("pass") ||
    normalized.includes("eligible") ||
    normalized === "processed" ||
    normalized === "approved" ||
    normalized === "success"
      ? "success"
      : normalized.includes("fail") ||
          normalized.includes("error") ||
          normalized.includes("block") ||
          normalized === "rejected"
        ? "danger"
        : "neutral";

  return (
    <span className={`status-badge ${tone}`}>
      {status.replaceAll("_", " ")}
    </span>
  );
}

function App() {
  const [apiStatus, setApiStatus] = useState("Checking...");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  const [selectedGLAccount, setSelectedGLAccount] = useState("");
  const [savingGLAccount, setSavingGLAccount] = useState(false);
  const [glAccountMessage, setGLAccountMessage] = useState("");

  const [reviewerName, setReviewerName] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [decisionMessage, setDecisionMessage] = useState("");

  async function loadInvoices() {
    setHistoryLoading(true);
    setHistoryError("");

    try {
      const data = await apiRequest<Invoice[]>("/documents/");
      setInvoices(data);
    } catch {
      setHistoryError("Could not load invoice history.");
    } finally {
      setHistoryLoading(false);
    }
  }

  async function loadInvoiceDetails(documentId: number) {
    setDetailsLoading(true);
    setDetailsError("");
    setSelectedInvoice(null);
    setSelectedGLAccount("");
    setGLAccountMessage("");
    setDecisionMessage("");
    setRejectionReason("");

    try {
      const data = await apiRequest<InvoiceDetails>(`/documents/${documentId}`);

      setSelectedInvoice(data);

      setSelectedGLAccount(
        data.approval.gl_account?.selected_account?.code ?? "",
      );
    } catch {
      setDetailsError("Could not load invoice details.");
    } finally {
      setDetailsLoading(false);
    }
  }

  useEffect(() => {
    apiRequest<{ status: string }>("/health")
      .then((data) =>
        setApiStatus(data.status === "ok" ? "Connected" : "Unexpected response"),
      )
      .catch(() => setApiStatus("Disconnected"));

    void loadInvoices();
  }, []);

  async function handleUpload() {
    if (!selectedFile) {
      setMessage("Please select a document.");
      return;
    }

    const allowedTypes = ["application/pdf", "image/png", "image/jpeg"];

    if (!allowedTypes.includes(selectedFile.type)) {
      setMessage("Only PDF, PNG and JPEG files are allowed.");
      return;
    }

    if (selectedFile.size > 4 * 1024 * 1024) {
      setMessage("File size must not exceed 4 MB.");
      return;
    }

    setUploading(true);
    setMessage("");
    setUploadResult(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const result = await apiRequest<UploadResponse>("/documents/upload", {
        method: "POST",
        body: formData,
      });

      setUploadResult(result);

      setMessage(
        result.duplicate_detected
          ? `Document uploaded successfully, but a potential duplicate was detected. Existing Document ID: ${result.duplicate_of_document_id}.`
          : "Document uploaded successfully.",
      );

      setSelectedFile(null);

      await loadInvoices();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveGLAccount() {
    if (!selectedInvoice || !selectedGLAccount) {
      setGLAccountMessage("Please select a GL account.");
      return;
    }

    setSavingGLAccount(true);
    setGLAccountMessage("");

    try {
      const result = await apiRequest<GLAccountResponse>(
        `/documents/${selectedInvoice.document_id}/gl-account`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ selected_gl_account: selectedGLAccount }),
        },
      );

      setSelectedInvoice({
        ...selectedInvoice,
        approval: result.approval,
      });

      setGLAccountMessage("GL account saved successfully.");

      await loadInvoices();
    } catch (error) {
      setGLAccountMessage(
        error instanceof Error ? error.message : "Could not save GL account.",
      );
    } finally {
      setSavingGLAccount(false);
    }
  }

  async function handleDecision(decision: "approve" | "reject") {
    if (!selectedInvoice) return;

    if (!reviewerName.trim()) {
      setDecisionMessage("Please enter the reviewer name.");
      return;
    }

    if (decision === "approve" && !selectedInvoice.approval.eligible) {
      setDecisionMessage("This invoice is not eligible for approval.");
      return;
    }

    if (decision === "reject" && !rejectionReason.trim()) {
      setDecisionMessage("Please provide a reason for rejection.");
      return;
    }

    const confirmed = window.confirm(
      decision === "approve"
        ? "Are you sure you want to approve this invoice?"
        : "Are you sure you want to reject this invoice?",
    );

    if (!confirmed) return;

    setDecisionLoading(true);
    setDecisionMessage("");

    try {
      const body =
        decision === "approve"
          ? { reviewed_by: reviewerName.trim() }
          : {
              reviewed_by: reviewerName.trim(),
              rejection_reason: rejectionReason.trim(),
            };

      const result = await apiRequest<DecisionResponse>(
        `/documents/${selectedInvoice.document_id}/${decision}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );

      setSelectedInvoice({
        ...selectedInvoice,
        decision: result.decision,
        reviewed_by: result.reviewed_by,
        reviewed_at: result.reviewed_at,
        rejection_reason: result.rejection_reason ?? null,
      });

      setDecisionMessage(result.message);

      await loadInvoices();
    } catch (error) {
      setDecisionMessage(
        error instanceof Error ? error.message : "Could not save the decision.",
      );
    } finally {
      setDecisionLoading(false);
    }
  }

  const filteredInvoices = invoices.filter((invoice) => {
    const query = searchTerm.toLowerCase();

    const matchesSearch =
      invoice.filename.toLowerCase().includes(query) ||
      (invoice.vendor_name ?? "").toLowerCase().includes(query) ||
      (invoice.invoice_number ?? "").toLowerCase().includes(query) ||
      String(invoice.document_id).includes(query);

    const matchesStatus =
      statusFilter === "all" ||
      invoice.status.toLowerCase() === statusFilter ||
      (statusFilter === "pending" && invoice.decision === "pending") ||
      (statusFilter === "approved" && invoice.decision === "approved") ||
      (statusFilter === "rejected" && invoice.decision === "rejected");

    return matchesSearch && matchesStatus;
  });

  const totalValue = invoices.reduce(
    (sum, invoice) => sum + (invoice.total_amount ?? 0),
    0,
  );

  const processedCount = invoices.filter(
    (invoice) => invoice.status.toLowerCase() === "processed",
  ).length;

  const approvedCount = invoices.filter(
    (invoice) => invoice.decision === "approved",
  ).length;

  const pendingCount = invoices.filter(
    (invoice) => invoice.decision === "pending",
  ).length;

  const isPendingReview = selectedInvoice?.decision === "pending";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">IR</div>
          <div>
            <strong>LedgerFlow</strong>
            <span>Invoice workspace</span>
          </div>
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          <a className="nav-item active" href="#dashboard">
            <span className="nav-icon">▦</span> Overview
          </a>
          <a className="nav-item" href="#upload">
            <span className="nav-icon">＋</span> Upload invoice
          </a>
          <a className="nav-item" href="#history">
            <span className="nav-icon">▤</span> Invoice history
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="connection-card">
            <span className={`connection-dot ${apiStatus === "Connected" ? "online" : ""}`} />
            <div>
              <strong>Backend connection</strong>
              <span>{apiStatus}</span>
            </div>
          </div>
          <div className="sidebar-footer">Local demo environment</div>
        </div>
      </aside>

      <main className="dashboard" id="dashboard">
        <header className="topbar">
          <div>
            <div className="eyebrow">FINANCE OPERATIONS</div>
            <h1>Invoice dashboard</h1>
            <p>Manage, validate and prepare supplier invoices for review.</p>
          </div>

          <div className="topbar-right">
            <span className="environment-pill"><span /> Demo mode</span>
            <div className="avatar">FI</div>
          </div>
        </header>

        <section className="metrics-grid">
          <div className="metric-card">
            <div className="metric-top">
              <span>Total documents</span>
              <span className="metric-icon blue">▤</span>
            </div>
            <div className="metric-value">{invoices.length}</div>
            <div className="metric-caption">Documents in your workspace</div>
          </div>

          <div className="metric-card">
            <div className="metric-top">
              <span>Pending review</span>
              <span className="metric-icon purple">◷</span>
            </div>
            <div className="metric-value">{pendingCount}</div>
            <div className="metric-caption">
              {approvedCount} invoices approved
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-top">
              <span>Processed documents</span>
              <span className="metric-icon green">✓</span>
            </div>
            <div className="metric-value">{processedCount}</div>
            <div className="metric-caption">
              {totalValue.toLocaleString("en-GB", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })} combined invoice value
            </div>
          </div>
        </section>

        <section className="content-card upload-card" id="upload">
          <div className="section-heading">
            <div>
              <div className="eyebrow">DOCUMENT INTAKE</div>
              <h2>Upload a new document</h2>
              <p>Start by adding a supplier invoice or receipt for processing.</p>
            </div>
            <span className="file-limit">MAX 4 MB</span>
          </div>

          <label className="upload-dropzone">
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              onChange={(event) => {
                setSelectedFile(event.target.files?.[0] ?? null);
                setMessage("");
                setUploadResult(null);
              }}
            />
            <div className="upload-icon">↑</div>
            <strong>{selectedFile ? selectedFile.name : "Choose a file to upload"}</strong>
            <span>
              {selectedFile
                ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB selected`
                : "Drag and drop is not enabled yet. Browse your device instead."}
            </span>
            <span className="browse-link">Browse files</span>
          </label>

          <div className="upload-bottom">
            <span>Supported formats: PDF, PNG, JPG</span>
            <button
              className="primary-button"
              type="button"
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
            >
              {uploading ? "Processing..." : "Upload document →"}
            </button>
          </div>

          {message && (
            <div className={`notice ${uploadResult ? "notice-success" : "notice-error"}`}>
              {message}
            </div>
          )}

          {uploadResult && (
            <div className="upload-result">
              <div className="result-heading">
                <span className="result-check">✓</span>
                <div>
                  <strong>Document received successfully</strong>
                  <span>Document #{uploadResult.document_id}</span>
                </div>
              </div>

              {uploadResult.duplicate_detected && (
                <div className="notice notice-error">
                  <strong>⚠ Potential duplicate invoice detected</strong>
                  <p>
                    This invoice matches an existing invoice based on supplier
                    VAT number and invoice number.
                  </p>
                  <p>
                    Existing invoice: Document #
                    {uploadResult.duplicate_of_document_id}
                  </p>
                  <p>
                    The new upload has been accepted. Please review both
                    documents before making an approval decision.
                  </p>
                </div>
              )}

              <div className="result-grid">
                <div>
                  <span>Vendor</span>
                  <strong>{uploadResult.extraction.vendor_name}</strong>
                </div>
                <div>
                  <span>Invoice number</span>
                  <strong>{uploadResult.extraction.invoice_number}</strong>
                </div>
                <div>
                  <span>Invoice total</span>
                  <strong>
                    {formatAmount(
                      uploadResult.extraction.total_amount,
                      uploadResult.extraction.currency,
                    )}
                  </strong>
                </div>
                <div>
                  <span>Processing status</span>
                  <strong>{uploadResult.status}</strong>
                </div>
              </div>

              <button
                className="text-button"
                onClick={() => loadInvoiceDetails(uploadResult.document_id)}
              >
                Review this invoice →
              </button>
            </div>
          )}
        </section>

        <section className="content-card history-card" id="history">
          <div className="section-heading history-heading">
            <div>
              <div className="eyebrow">YOUR DOCUMENTS</div>
              <h2>Invoice history</h2>
              <p>Search and review documents previously added to the workspace.</p>
            </div>

            <button
              className="secondary-button"
              onClick={loadInvoices}
              disabled={historyLoading}
            >
              ↻ {historyLoading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="table-toolbar">
            <div className="search-box">
              <span>⌕</span>
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search vendor, invoice or filename..."
              />
            </div>

            <select
              className="filter-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              <option value="processed">Processed</option>
              <option value="pending">Pending review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          {historyError && <div className="notice notice-error">{historyError}</div>}

          {historyLoading ? (
            <div className="empty-state">Loading your documents...</div>
          ) : filteredInvoices.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">▤</div>
              <strong>
                {invoices.length === 0 ? "No invoices yet" : "No matching invoices"}
              </strong>
              <span>
                {invoices.length === 0
                  ? "Upload your first document to see it here."
                  : "Try changing your search or status filter."}
              </span>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="invoice-table">
                <thead>
                  <tr>
                    <th>Document</th>
                    <th>Vendor</th>
                    <th>Invoice number</th>
                    <th>Uploaded</th>
                    <th>Amount</th>
                    <th>Review decision</th>
                    <th></th>
                  </tr>
                </thead>

                <tbody>
                  {filteredInvoices.map((invoice) => (
                    <tr key={invoice.document_id}>
                      <td>
                        <div className="document-cell">
                          <span className="pdf-icon">PDF</span>
                          <div>
                            <strong>{invoice.filename}</strong>
                            <span>
                              DOC-{String(invoice.document_id).padStart(4, "0")}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>{invoice.vendor_name ?? "—"}</td>
                      <td>{invoice.invoice_number ?? "—"}</td>
                      <td>{formatDate(invoice.uploaded_at)}</td>
                      <td className="amount-cell">
                        {formatAmount(invoice.total_amount, invoice.currency)}
                      </td>
                      <td>
                        <StatusBadge status={invoice.decision || "pending"} />
                      </td>
                      <td>
                        <button
                          className="view-button"
                          onClick={() => loadInvoiceDetails(invoice.document_id)}
                        >
                          Review →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="table-footer">
            Showing {filteredInvoices.length} of {invoices.length} documents
          </div>
        </section>

        {(detailsLoading || detailsError || selectedInvoice) && (
          <section className="content-card details-card" id="details">
            <div className="section-heading">
              <div>
                <div className="eyebrow">DOCUMENT REVIEW</div>
                <h2>Invoice details</h2>
                <p>
                  Review extracted information, validation checks and
                  accounting classification.
                </p>
              </div>

              <button
                className="secondary-button"
                onClick={() => {
                  setSelectedInvoice(null);
                  setSelectedGLAccount("");
                  setGLAccountMessage("");
                  setDetailsError("");
                  setDecisionMessage("");
                }}
              >
                Close ×
              </button>
            </div>

            {detailsLoading && (
              <div className="empty-state">Loading invoice details...</div>
            )}

            {detailsError && (
              <div className="notice notice-error">{detailsError}</div>
            )}

            {selectedInvoice && (
              <>
                <div className="review-banner">
                  <div>
                    <span className="eyebrow">
                      DOCUMENT #{selectedInvoice.document_id}
                    </span>
                    <h3>
                      {selectedInvoice.extraction.vendor_name ||
                        selectedInvoice.filename}
                    </h3>
                    <p>
                      {selectedInvoice.extraction.invoice_number} · Uploaded{" "}
                      {formatDate(selectedInvoice.uploaded_at)}
                    </p>
                  </div>
                  <StatusBadge status={selectedInvoice.validation.overall_status} />
                </div>

                <div className="detail-summary-grid">
                  <div>
                    <span>Invoice total</span>
                    <strong>
                      {formatAmount(
                        selectedInvoice.extraction.total_amount,
                        selectedInvoice.extraction.currency,
                      )}
                    </strong>
                  </div>
                  <div>
                    <span>Invoice date</span>
                    <strong>
                      {formatDate(selectedInvoice.extraction.invoice_date)}
                    </strong>
                  </div>
                  <div>
                    <span>Due date</span>
                    <strong>
                      {formatDate(selectedInvoice.extraction.due_date)}
                    </strong>
                  </div>
                  <div>
                    <span>Can proceed</span>
                    <strong>
                      {selectedInvoice.validation.can_proceed ? "Yes" : "No"}
                    </strong>
                  </div>
                </div>

                <div className="detail-columns">
                  <div className="detail-panel">
                    <h3>Extracted information</h3>

                    <div className="info-list">
                      {[
                        ["Supplier", selectedInvoice.extraction.vendor_name],
                        ["Supplier VAT", selectedInvoice.extraction.supplier_vat_number],
                        ["Customer", selectedInvoice.extraction.customer_name],
                        ["Customer VAT", selectedInvoice.extraction.customer_vat_number],
                        ["Invoice number", selectedInvoice.extraction.invoice_number],
                        ["Invoice date", formatDate(selectedInvoice.extraction.invoice_date)],
                        ["Due date", formatDate(selectedInvoice.extraction.due_date)],
                        ["Subtotal", formatAmount(selectedInvoice.extraction.subtotal, selectedInvoice.extraction.currency)],
                        ["VAT rate", `${selectedInvoice.extraction.vat_rate}%`],
                        ["VAT amount", formatAmount(selectedInvoice.extraction.vat_amount, selectedInvoice.extraction.currency)],
                        ["Total", formatAmount(selectedInvoice.extraction.total_amount, selectedInvoice.extraction.currency)],
                        ["Extraction source", selectedInvoice.extraction.source],
                      ].map(([label, value]) => (
                        <div className="info-row" key={label}>
                          <span>{label}</span>
                          <strong>{value || "—"}</strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="detail-panel">
                    <h3>Validation overview</h3>

                    <div className="validation-summary">
                      <div className="validation-score">
                        <span>
                          {selectedInvoice.validation.can_proceed ? "✓" : "!"}
                        </span>
                        <div>
                          <strong>
                            {selectedInvoice.validation.can_proceed
                              ? "Checks passed"
                              : "Review required"}
                          </strong>
                          <small>
                            {selectedInvoice.validation.overall_status}
                          </small>
                        </div>
                      </div>
                    </div>

                    <h4>Financial checks</h4>
                    <div className="check-list">
                      {selectedInvoice.validation.financial.checks.map(
                        (check, index) => (
                          <div
                            className="check-row"
                            key={`${check.check}-${index}`}
                          >
                            <span>{check.check.replaceAll("_", " ")}</span>
                            <StatusBadge status={check.status} />
                          </div>
                        ),
                      )}
                    </div>

                    <h4>Invoice detail checks</h4>
                    <div className="check-list">
                      {selectedInvoice.validation.invoice_details.checks.map(
                        (check, index) => (
                          <div
                            className="check-row"
                            key={`${check.check}-${index}`}
                          >
                            <span>{check.check.replaceAll("_", " ")}</span>
                            <StatusBadge status={check.status} />
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                </div>

                <div className="detail-panel full-panel">
                  <h3>Exceptions and warnings</h3>

                  {selectedInvoice.validation.errors.length === 0 &&
                  selectedInvoice.validation.warnings.length === 0 ? (
                    <div className="clean-message">
                      ✓ No validation errors or warnings found.
                    </div>
                  ) : (
                    <>
                      {selectedInvoice.validation.errors.map((item, index) => (
                        <div
                          className="exception-row error-row"
                          key={`error-${index}`}
                        >
                          <strong>Error</strong>
                          <span>{item.check.replaceAll("_", " ")}</span>
                        </div>
                      ))}

                      {selectedInvoice.validation.warnings.map((item, index) => (
                        <div
                          className="exception-row warning-row"
                          key={`warning-${index}`}
                        >
                          <strong>
                            {item.check === "duplicate_invoice"
                              ? "⚠ Duplicate warning"
                              : "Warning"}
                          </strong>

                          <div>
                            <span>{item.check.replaceAll("_", " ")}</span>

                            {typeof item.message === "string" && (
                              <p>{item.message}</p>
                            )}

                            {typeof item.existing_document_id === "number" && (
                              <p>
                                Existing invoice: Document #
                                {item.existing_document_id}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>

                <div className="detail-panel full-panel accounting-panel">
                  <div className="accounting-heading">
                    <div>
                      <div className="eyebrow">ACCOUNTING CLASSIFICATION</div>
                      <h3>General ledger account</h3>
                      <p>
                        Assign an account before checking approval eligibility.
                      </p>
                    </div>

                    <StatusBadge
                      status={
                        selectedInvoice.approval.eligible
                          ? "Eligible"
                          : "Not eligible"
                      }
                    />
                  </div>

                  <label htmlFor="gl-account">Select GL account</label>

                  <select
                    id="gl-account"
                    className="gl-select"
                    value={selectedGLAccount}
                    onChange={(event) => {
                      setSelectedGLAccount(event.target.value);
                      setGLAccountMessage("");
                    }}
                    disabled={savingGLAccount || !isPendingReview}
                  >
                    <option value="">Choose an account...</option>

                    {GL_ACCOUNTS.map((account) => (
                      <option key={account.code} value={account.code}>
                        {account.code} — {account.name}
                      </option>
                    ))}
                  </select>

                  {selectedGLAccount && (
                    <p className="account-description">
                      {
                        GL_ACCOUNTS.find(
                          (account) => account.code === selectedGLAccount,
                        )?.description
                      }
                    </p>
                  )}

                  <button
                    className="primary-button"
                    onClick={handleSaveGLAccount}
                    disabled={
                      !selectedGLAccount ||
                      savingGLAccount ||
                      !isPendingReview
                    }
                  >
                    {savingGLAccount ? "Saving..." : "Save GL account"}
                  </button>

                  {glAccountMessage && (
                    <div
                      className={`notice ${
                        glAccountMessage.includes("successfully")
                          ? "notice-success"
                          : "notice-error"
                      }`}
                    >
                      {glAccountMessage}
                    </div>
                  )}

                  <div className="approval-result">
                    <div className="approval-row">
                      <span>Eligibility status</span>
                      <strong>{selectedInvoice.approval.status}</strong>
                    </div>

                    {selectedInvoice.approval.gl_account && (
                      <div className="approval-row">
                        <span>GL validation</span>
                        <StatusBadge
                          status={selectedInvoice.approval.gl_account.status}
                        />
                      </div>
                    )}

                    <div className="approval-row">
                      <span>Approval blockers</span>
                      <strong>{selectedInvoice.approval.reasons.length}</strong>
                    </div>

                    {selectedInvoice.approval.reasons.map((reason, index) => (
                      <div
                        className="exception-row warning-row"
                        key={index}
                      >
                        <span>{reason}</span>
                      </div>
                    ))}

                    <p className="disclaimer">
                      Eligibility indicates that the current checks allow the
                      invoice to proceed. It does not mean that the invoice
                      has been formally approved or paid.
                    </p>
                  </div>
                </div>

                <div className="detail-panel full-panel decision-panel">
                  <div className="accounting-heading">
                    <div>
                      <div className="eyebrow">FINAL REVIEW</div>
                      <h3>Approval decision</h3>
                      <p>
                        Record the finance reviewer's final decision for this
                        invoice.
                      </p>
                    </div>

                    <StatusBadge
                      status={selectedInvoice.decision || "pending"}
                    />
                  </div>

                  {selectedInvoice.decision === "pending" ? (
                    <>
                      <label htmlFor="reviewer-name">Reviewer name</label>

                      <input
                        id="reviewer-name"
                        className="gl-select"
                        value={reviewerName}
                        onChange={(event) =>
                          setReviewerName(event.target.value)
                        }
                        placeholder="Enter reviewer name"
                        disabled={decisionLoading}
                      />

                      <label htmlFor="rejection-reason">
                        Rejection reason
                      </label>

                      <textarea
                        id="rejection-reason"
                        className="gl-select"
                        value={rejectionReason}
                        onChange={(event) =>
                          setRejectionReason(event.target.value)
                        }
                        placeholder="Explain why this invoice is being rejected (required for rejection)"
                        rows={3}
                        disabled={decisionLoading}
                      />

                      {!selectedInvoice.approval.eligible && (
                        <div className="notice notice-error">
                          This invoice is not eligible for approval. Resolve
                          its validation or GL account blockers first.
                          Rejection is still available.
                        </div>
                      )}

                      <div className="decision-actions">
                        <button
                          className="primary-button"
                          onClick={() => handleDecision("approve")}
                          disabled={
                            decisionLoading ||
                            !selectedInvoice.approval.eligible
                          }
                        >
                          {decisionLoading
                            ? "Saving..."
                            : "✓ Approve invoice"}
                        </button>

                        <button
                          className="secondary-button reject-button"
                          onClick={() => handleDecision("reject")}
                          disabled={decisionLoading}
                        >
                          {decisionLoading
                            ? "Saving..."
                            : "✕ Reject invoice"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="decision-complete">
                      <h4>
                        {selectedInvoice.decision === "approved"
                          ? "✓ Invoice approved"
                          : "✕ Invoice rejected"}
                      </h4>

                      <div className="approval-row">
                        <span>Reviewed by</span>
                        <strong>{selectedInvoice.reviewed_by || "—"}</strong>
                      </div>

                      <div className="approval-row">
                        <span>Decision date</span>
                        <strong>
                          {formatDate(selectedInvoice.reviewed_at)}
                        </strong>
                      </div>

                      {selectedInvoice.rejection_reason && (
                        <div className="approval-row">
                          <span>Rejection reason</span>
                          <strong>
                            {selectedInvoice.rejection_reason}
                          </strong>
                        </div>
                      )}

                      <p className="disclaimer">
                        This invoice has already been reviewed. Its decision
                        and accounting classification are read-only.
                      </p>
                    </div>
                  )}

                  {decisionMessage && (
                    <div
                      className={`notice ${
                        decisionMessage.toLowerCase().includes("successfully")
                          ? "notice-success"
                          : "notice-error"
                      }`}
                    >
                      {decisionMessage}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        <footer className="dashboard-footer">
          <span>LedgerFlow · Invoice review workspace</span>
          <span>Local demo · No Azure services connected</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
