from pathlib import Path
import json, re
from xml.sax.saxutils import escape
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
inventory = json.loads((ROOT / '.local/deployment-inventory.json').read_text(encoding='utf-8'))
OUT = ROOT / 'output/pdf'
OUT.mkdir(parents=True, exist_ok=True)
PDF = OUT / 'SAPHIRE-Deployment-Report.pdf'
for name, file in [('Body','arial.ttf'),('BodyBold','arialbd.ttf'),('Display','georgia.ttf'),('Code','consola.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(Path('C:/Windows/Fonts') / file)))
pdfmetrics.registerFontFamily('Body',normal='Body',bold='BodyBold',italic='Body',boldItalic='BodyBold')
GREEN = colors.HexColor('#12372A'); INK = colors.HexColor('#1C1C1C'); MUTED = colors.HexColor('#667165')
LINE = colors.HexColor('#DCE1D8'); LIGHT = colors.HexColor('#F3F5F0')
styles = {
 'title': ParagraphStyle('title',fontName='Display',fontSize=25,leading=29,textColor=GREEN,spaceAfter=10),
 'lead': ParagraphStyle('lead',fontName='Body',fontSize=10,leading=14,textColor=INK,spaceAfter=12),
 'h2': ParagraphStyle('h2',fontName='BodyBold',fontSize=11,leading=14,textColor=GREEN,spaceBefore=9,spaceAfter=6),
 'body': ParagraphStyle('body',fontName='Body',fontSize=9,leading=12,textColor=INK,spaceAfter=5),
 'small': ParagraphStyle('small',fontName='Body',fontSize=8,leading=10.5,textColor=MUTED,spaceAfter=3),
 'cell': ParagraphStyle('cell',fontName='Body',fontSize=8.4,leading=11.4,textColor=INK),
 'head': ParagraphStyle('head',fontName='BodyBold',fontSize=8,leading=11,textColor=colors.white),
 'code': ParagraphStyle('code',fontName='Code',fontSize=8.2,leading=11,textColor=INK,spaceAfter=5,wordWrap='CJK'),
}
def p(text, style='body'):
    return Paragraph(text,styles[style])
def plain(text):
    return escape(str(text)).replace('\n','<br/>')
def link(label,url):
    return f'<link href="{escape(url, {chr(34): "&quot;"})}" color="#1A6049"><u>{plain(label)}</u></link>'
def table(headers,rows,widths):
    data = [[p(plain(x),'head') for x in headers]] + [[p(plain(x),'cell') for x in row] for row in rows]
    t=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([
      ('BACKGROUND',(0,0),(-1,0),GREEN),('VALIGN',(0,0),(-1,-1),'TOP'),
      ('LEFTPADDING',(0,0),(-1,-1),9),('RIGHTPADDING',(0,0),(-1,-1),9),
      ('TOPPADDING',(0,0),(-1,-1),5),('BOTTOMPADDING',(0,0),(-1,-1),5),
      ('LINEBELOW',(0,0),(-1,0),.5,GREEN),('LINEBELOW',(0,1),(-1,-1),.35,LINE),
      ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,LIGHT]),
    ]))
    return t
def heading(title,subtitle):
    return [p(title,'title'),p(subtitle,'lead')]
def code(text):
    return p(plain(text),'code')

story=[]
story += heading('Your project, at a glance','Inspected 2 December 2026. Local application is connected; no online deployment is configured in the project. Secret values are excluded.')
story.append(p('Accounts and database','h2'))
accounts = inventory.get('accounts',[])
account_text='; '.join(f"{a['email']} ({', '.join(r['role']['name'] for r in a['roles'])})" for a in accounts)
counts=inventory['counts']
story.append(table(['Item','Verified current state'],[
 ('App login accounts',account_text or 'No account records verified'),
 ('Account totals',f"{counts['users']} account; 0 customers. Roles available: Super Admin, Admin, Inventory Manager, Order Manager, Customer."),
 ('Database','PostgreSQL 18.3. Host 127.0.0.1:55432; database saphire_utf8; schema public; database user saphire.'),
 ('Stored data',f"{counts['products']} products, {counts['orders']} orders, {counts['reviews']} reviews, {counts['addresses']} saved addresses. 40 Prisma models."),
 ('Credentials','Admin password: .local/admin.txt. DB password and JWT secret: backend/.env; DB bootstrap copy: .local/database.json.'),
 ('Login provider','Custom Express JWT + bcrypt. Supabase Auth and Google OAuth are not connected.'),
],[113,398]))
story.append(p('Local URLs and tools','h2'))
story.append(table(['Purpose','URL or location'],[
 ('Storefront / admin','http://localhost:3000/  |  http://localhost:3000/admin'),
 ('API / health','http://localhost:4100/api  |  http://localhost:4100/api/health'),
 ('Swagger / OpenAPI','http://localhost:4100/api/docs  |  /api/openapi.json'),
 ('Database browser','Prisma Studio: from backend run npx prisma studio --port 5555; then http://localhost:5555. Not currently started by the app.'),
 ('API / browser tests','Postman: docs/postman.collection.json. Supertest: npm test. Playwright: npm run test:e2e.'),
 ('Runtime / UI','Node 24; Next.js 16 / React 19 / TypeScript; Tailwind, Framer Motion, Zustand, TanStack Query, React Hook Form, Zod.'),
 ('Database / automation','Prisma 6 schema + migrations; Dockerfile and docker-compose.yml; .github/workflows/ci.yml tests/builds only.'),
 ('Product photographs','frontend/public/images; original source URLs in sources.json. Local seed photos originated on Unsplash.'),
],[113,398]))
story.append(p('Files you will use','h2'))
story.append(p('<b>Local config:</b> backend/.env; frontend/.env.local. <b>Schema:</b> backend/prisma/schema.prisma. <b>Cloud templates prepared:</b> docs/production-api.env.example; docs/production-storefront.env.example; docs/render-settings.txt.','small'))
story.append(p('Current Git root is the parent Rujula sharma folder. Its origin is RujulaSharma/devharbour.git; this is not a dedicated SAPHIRE repository.','small'))
story.append(PageBreak())

story += heading('Where to deploy','Recommended for this codebase: Render for both Node services, Supabase for PostgreSQL, then Cloudinary and Resend for uploads and emails.')
story.append(table(['Platform / dashboard','Use and current project connection'],[
 ('GitHub - github.com','Create a separate saphire repository containing only this project. Existing evidence is a parent Git remote, not a SAPHIRE hosting connection.'),
 ('Render - dashboard.render.com','Create two Node Web Services: saphire-api and saphire-storefront. No Render credentials or live service URLs are configured.'),
 ('Supabase - supabase.com/dashboard','Create a PostgreSQL project. No Supabase connection exists yet. Use Connect to copy its exact SQL connection strings.'),
 ('Cloudinary - console.cloudinary.com','For admin image/video uploads. Cloud name, API key and API secret are all missing. Find them in Console Settings > API Keys.'),
 ('Resend - resend.com/overview','For verification, password-reset and order emails using current SMTP code. No SMTP credentials are set. Verify your sender domain first.'),
 ('Redis - optional','Skip for the first deployment. Later use Render Key Value or another Redis provider and set REDIS_URL. Cache failure does not replace the database.'),
 ('Domain / payments','saphire.cv appears in metadata; registration and DNS ownership are unverified. Razorpay is a future adapter, not an active payment account/integration.'),
],[162,349]))
story.append(p('Render settings: API service','h2'))
story.append(p('Runtime: <b>Node</b>. Root directory: <b>leave blank</b> (repository root). NODE_VERSION: <b>24.22.1</b>. Health path: <b>/api/health</b>.','body'))
story.append(code('Build: npm ci --include=dev && npm run db:generate && npm run build -w backend'))
story.append(code('Pre-deploy: npm run db:migrate'))
story.append(code('Start: npm run start -w backend'))
story.append(p('Render settings: storefront service','h2'))
story.append(p('Runtime: <b>Node Web Service</b>, not Static Site. Root directory: <b>leave blank</b>. NODE_VERSION: <b>24.22.1</b>. Health path: <b>/</b>.','body'))
story.append(code('Build: npm ci --include=dev && npm run build -w frontend'))
story.append(code('Start: npm run start -w frontend -- --port $PORT'))
story.append(p('Plan choice','h2'))
story.append(p('Use free services for a demo only. For a store, choose always-on compute. Render Free sleeps when idle and blocks SMTP ports 465/587; the current email worker needs an awake API and working SMTP. No plan has been purchased. [1, 2]','body'))
story.append(p('Provider login ownership cannot be inferred from local source files. "Missing" here means the project has no configured connection, not that you do not own an account.','small'))
story.append(p('ADMIN_EMAIL / ADMIN_PASSWORD are bootstrap inputs. Editing them later does not change an existing database login. Use account password management instead. No SUPABASE_URL or anon key is required by the current Prisma-only backend.','small'))
story.append(PageBreak())

story += heading('Environment change sheet','Set production values in the hosting dashboard. Keep local files for localhost. Never put database credentials or JWT secrets in the storefront service.')
story.append(table(['Variable / destination','Current','Online value or source'],[
 ('API_ORIGIN - storefront','127.0.0.1:4100','Actual HTTPS API URL, e.g. https://YOUR-API.onrender.com. Set before build; rebuild after changes.'),
 ('NODE_VERSION - both','Host Node 24','24.22.1'),
 ('NODE_ENV - both','API: development','production'),
 ('PORT - API / storefront','4100 / 3000','Let Render supply PORT. Do not copy local ports. Storefront start command uses $PORT.'),
 ('FRONTEND_URL - API','localhost:3000','Exact browser origin: first the storefront onrender.com URL, later https://saphire.cv. No trailing slash.'),
 ('DATABASE_URL - API','Local saphire_utf8','Supabase SQL URL. For this persistent API, use Session pooler :5432 when IPv4 connectivity is needed. [3]'),
 ('DIRECT_URL - API','Same local DB','Reachable Supabase direct/session URL for Prisma migrations. Copy from Connect; use required TLS. [3]'),
 ('JWT_SECRET - API','Configured; hidden','Generate a NEW random secret, at least 32 characters. Store as a backend secret.'),
 ('ALLOW_DEV_PAYMENTS - API','true','false. Production rejects the simulator.'),
 ('ADMIN_EMAIL - seed only','Local admin','Your real admin email, used only to create a new database admin.'),
 ('ADMIN_PASSWORD - seed only','Configured; hidden','NEW unique password, at least 12 characters. Remove bootstrap secret from service after initial seed.'),
 ('CLOUDINARY_CLOUD_NAME - API','Not configured','Cloudinary Console Settings > API Keys: cloud name.'),
 ('CLOUDINARY_API_KEY - API','Not configured','Cloudinary API key. [4]'),
 ('CLOUDINARY_API_SECRET - API','Not configured','Cloudinary secret; backend only. [4]'),
 ('SMTP_HOST - API','Not configured','smtp.resend.com'),
 ('SMTP_PORT - API','Not configured','587 on a service that allows SMTP; current code also supports 465.'),
 ('SMTP_USER - API','Not configured','resend'),
 ('SMTP_PASSWORD - API','Not configured','Resend API key, stored as a secret. [5]'),
 ('EMAIL_FROM - API','Fallback in code','Saphire <hello@YOUR_VERIFIED_DOMAIN>. Address/domain must be verified in your email provider. [5]'),
 ('REDIS_URL - API','Not configured','Optional Redis connection URL; leave empty initially.'),
 ('RAZORPAY_KEY_ID - API','Not configured','Future integration only; leave empty.'),
 ('RAZORPAY_KEY_SECRET - API','Not configured','Future integration only; leave empty.'),
 ('RAZORPAY_WEBHOOK_SECRET - API','Not configured','Future integration only; keys alone do not enable checkout payments.'),
],[176,87,248]))

story.append(PageBreak())

story += heading('Switch online: do this in order','This is the deployment runbook. No cloud services, DNS records, subscriptions or live payments have been changed.')
steps=[
 ('1. Separate the source','Create a new GitHub repository with only saphire/ contents. Keep .env, .local, database files and node_modules excluded. Keep package-lock.json, migrations and public/images.'),
 ('2. Create the cloud database','Supabase: create the project; copy SQL connection strings. Because the app uses Prisma only, disable the unused Supabase Data API before exposing customer data. [3, 6]'),
 ('3. Create the Render API','Use page 2 commands and page 3 secrets. Run migrations against the EMPTY Supabase database. Keep localhost unchanged.'),
 ('4. Bootstrap the demo catalogue','There are 0 customers and 0 orders. For a fresh demo, run npm run db:seed once with a real ADMIN_EMAIL and new ADMIN_PASSWORD after migration. Products remain illustrative.'),
 ('5. Create the Render storefront','Set API_ORIGIN to the actual API HTTPS URL, then build and start. Set API FRONTEND_URL to the exact storefront HTTPS origin and redeploy the API before testing checkout.'),
 ('6. Enable uploads and mail','Set Cloudinary credentials. Verify the sender domain in Resend and set SMTP variables. Leave Redis empty unless you choose a provider. Leave Razorpay disabled.'),
 ('7. Test the deployed URLs','Check /, /admin and /api/health. Test sign-in, guest bag, order review, inventory, cancellation, image upload and verification/reset email delivery. Use staging data and COD/dev-safe flows.'),
 ('8. Attach saphire.cv','At your domain provider, add the exact DNS records Render requests. Wait for HTTPS. Change FRONTEND_URL to https://saphire.cv and redeploy. Redirect www to the chosen hostname. '),
 ('9. Future updates','Push changes to the dedicated GitHub repository and use Render auto-deploy. Run new Prisma migrations before API releases; rebuild storefront whenever API_ORIGIN changes.'),
]
for title,body in steps:
    story.append(KeepTogether([p(title,'h2'),p(body,'body')]))
story.append(p('Before accepting real customer orders','h2'))
story.append(p('Configure proxy-aware rate limiting for the chosen host; replace sample product specifications/photos and policy drafts; use a real admin identity; verify taxes, shipping and return settings. COD exists; real Razorpay charging/refunds still require implementation. Existing SQL data should be exported/restored instead of reseeded if real accounts or orders are added later.','body'))
story.append(p('Official references (checked 2 December 2026)','h2'))
sources=[
 ('[1] Render Next.js / Express hosting','https://render.com/docs/deploy-nextjs-app'),
 ('[2] Render free-service limits / SMTP','https://render.com/docs/free'),
 ('[3] Supabase PostgreSQL connections','https://supabase.com/docs/guides/database/connecting-to-postgres'),
 ('[4] Cloudinary credentials','https://cloudinary.com/documentation/developer_onboarding_faq_find_credentials'),
 ('[5] Resend SMTP settings','https://resend.com/docs/send-with-smtp'),
 ('[6] Supabase Prisma / Data API setup','https://supabase.com/docs/guides/database/prisma'),
]
for title,url in sources: story.append(p(link(title,url),'small'))

def decorate(canvas,doc):
    canvas.saveState()
    canvas.setFillColor(GREEN);canvas.setFont('BodyBold',8)
    canvas.drawString(42,A4[1]-28,'SAPHIRE  /  PROJECT & DEPLOYMENT REPORT')
    canvas.setStrokeColor(LINE);canvas.line(42,35,A4[0]-42,35)
    canvas.setFont('Body',7);canvas.setFillColor(MUTED)
    canvas.drawString(42,23,'Private project inventory - secret values omitted - 2 December 2026')
    canvas.drawRightString(A4[0]-42,23,str(doc.page))
    canvas.restoreState()

doc=SimpleDocTemplate(str(PDF),pagesize=A4,leftMargin=42,rightMargin=42,topMargin=47,bottomMargin=45,title='SAPHIRE - Project Inventory and Online Deployment',author='SAPHIRE project audit')
doc.build(story,onFirstPage=decorate,onLaterPages=decorate)
reader=PdfReader(str(PDF))
text='\n'.join(page.extract_text() or '' for page in reader.pages)
assert len(reader.pages)==4,f'Expected 4 pages, got {len(reader.pages)}'
assert 'admin@saphire.local' in text and 'saphire_utf8' in text
# Reject any accidentally included local secrets without revealing them.
local_env=dict(re.findall(r'^([A-Z_]+)=(.*)$',(ROOT/'backend/.env').read_text(encoding='utf-8'),re.MULTILINE))
for key in ['JWT_SECRET','ADMIN_PASSWORD']:
    value=local_env.get(key)
    if value and value in text: raise ValueError('Secret value found in report')
print(f'Created {PDF}; {len(reader.pages)} pages; secret-value scan passed.')
