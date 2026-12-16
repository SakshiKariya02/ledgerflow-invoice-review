\# LedgerFlow — Invoice Review \& Finance Processing System



LedgerFlow is a full-stack invoice processing and finance review application designed to demonstrate how businesses can digitise invoice intake, financial validation, accounting classification and approval workflows.



The application allows users to upload invoices, review extracted information, identify potential duplicates, validate financial details, assign General Ledger (GL) accounts and record finance approval or rejection decisions.



\## Features



\- \*\*Invoice Upload:\*\* Upload PDF, PNG and JPEG invoice documents.

\- \*\*Invoice Data Extraction:\*\* Extract invoice information using PDF text processing and a mock extraction provider.

\- \*\*Financial Validation:\*\* Check invoice details, VAT information, subtotal, tax and total calculations.

\- \*\*Duplicate Detection:\*\* Identify potential duplicate invoices using supplier VAT number and invoice number.

\- \*\*GL Account Classification:\*\* Assign invoices to predefined accounting categories.

\- \*\*Finance Review Workflow:\*\* Approve or reject invoices with reviewer details and decision timestamps.

\- \*\*Rejection Reasons:\*\* Record explanations when invoices are rejected.

\- \*\*Review History:\*\* Persist invoice records and review decisions in SQLite.

\- \*\*REST API:\*\* Backend endpoints built with FastAPI.



\## Technology Stack



| Layer | Technologies |

|---|---|

| Frontend | React, TypeScript, Vite |

| Backend | Python, FastAPI, Pydantic |

| Database | SQLite, SQLAlchemy |

| Document Processing | PyPDF, Python |

| Financial Validation | Python, python-stdnum |

| Package Management | uv, pnpm |



\## Application Architecture



```text

\&#x20;               User

\&#x20;                 |

\&#x20;                 v

\&#x20;         React + TypeScript

\&#x20;                 |

\&#x20;                 v

\&#x20;            FastAPI

\&#x20;                 |

\&#x20;         +-------+-------+

\&#x20;         |       |       |

\&#x20;         v       v       v

\&#x20;     Document  Financial  Duplicate

\&#x20;     Processing Validation Detection

\&#x20;         |       |       |

\&#x20;         +-------+-------+

\&#x20;                 |

\&#x20;                 v

\&#x20;         GL Classification

\&#x20;                 |

\&#x20;                 v

\&#x20;         Finance Review

\&#x20;          /         \\\\

\&#x20;      Approve      Reject

\&#x20;          \\\\         /

\&#x20;                 |

\&#x20;                 v

\&#x20;          SQLite Database

```



\## Invoice Processing Workflow



1\. Upload an invoice document.

2\. Extract invoice information.

3\. Validate supplier and customer details.

4\. Check financial calculations and VAT information.

5\. Identify potential duplicate invoices.

6\. Review validation results and accounting classification.

7\. Assign a GL account.

8\. Approve or reject the invoice.

9\. Store the review decision and reviewer information.



\## General Ledger Categories



The prototype includes predefined accounting categories such as:



\- 6000 — Office Supplies

\- 6100 — Repairs and Maintenance

\- 6200 — Cleaning Supplies

\- 6300 — Utilities

\- 6400 — Travel and Transport

\- 6500 — Fuel

\- 6600 — IT and Software

\- 6700 — Professional Services

\- 6800 — Staff Expenses



\## Project Structure



```text

ledgerflow-invoice-review/

│

├── backend/

│   ├── app/

│   │   ├── accounting/

│   │   ├── database/

│   │   ├── models/

│   │   ├── providers/

│   │   ├── repositories/

│   │   ├── routes/

│   │   ├── schemas/

│   │   └── services/

│   ├── pyproject.toml

│   └── uv.lock

│

├── frontend/

│   ├── src/

│   ├── package.json

│   └── pnpm-lock.yaml

│

├── docs/

├── samples/

├── .gitignore

└── README.md

```



\## Running Locally



\### Prerequisites



\- Python 3.12 or newer

\- uv

\- Node.js 22 or newer

\- pnpm



\### 1. Backend Setup



Open a terminal:



```bash

cd backend

uv sync --locked

uv run uvicorn app.main:app --reload --port 8001

```



Backend health check:



```text

http://127.0.0.1:8001/health

```



\### 2. Frontend Setup



Open a second terminal:



```bash

cd frontend

pnpm install --frozen-lockfile

pnpm dev

```



Open the frontend:



```text

http://localhost:5173

```



The frontend API configuration uses `VITE\\\_API\\\_BASE\\\_URL`. Set it to `http://127.0.0.1:8001` in `frontend/.env` if required.



\## API Endpoints



| Method | Endpoint | Purpose |

|---|---|---|

| POST | `/documents/upload` | Upload an invoice |

| GET | `/documents/` | Retrieve invoice records |

| GET | `/documents/{document\\\_id}` | Retrieve invoice details |

| POST | `/documents/{document\\\_id}/gl-account` | Assign a GL account |

| POST | `/documents/{document\\\_id}/approve` | Approve an invoice |

| POST | `/documents/{document\\\_id}/reject` | Reject an invoice |

| DELETE | `/documents/{document\\\_id}` | Delete an invoice record |



\## Current Prototype Scope



LedgerFlow is currently a locally runnable demonstration.



\- PDF text extraction is supported.

\- Image extraction currently uses a mock provider; production OCR is not implemented.

\- Azure Document Intelligence and Azure OpenAI integration are not currently active.

\- Invoice validation and duplicate detection use application-defined rules.

\- SQLite provides local persistence.

\- User authentication and role-based access control are not implemented.



Use synthetic invoices for testing. Do not upload confidential financial documents.



\## Future Enhancements



\- Azure Document Intelligence integration for OCR.

\- AI-assisted invoice data extraction.

\- Authentication and role-based access control.

\- Configurable approval workflows.

\- Advanced audit trails and reporting.

\- Production database integration.

\- Automated testing and deployment pipelines.



\## Purpose



This project demonstrates practical application of full-stack development, financial process automation, document processing, data validation, accounting workflows and business process improvement.







\## Acknowledgements



This project was developed using the

\[daveebbelaar/e2e-invoice-review](https://github.com/daveebbelaar/e2e-invoice-review)

starter project as its foundation.



The application was subsequently extended and customised with additional

invoice validation, duplicate detection, accounting classification,

database persistence and finance review workflows.

