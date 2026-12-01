const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatDate = (value, fallback = 'N/A') => {
  if (!value) return fallback;
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? fallback
    : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

/**
 * Generates a high-resolution PNG Completion Certificate File for an intern using Canvas.
 */
export async function generateCertificatePngFile(intern, score) {
  const width = 1400;
  const height = 990;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Subtle corner accents
  ctx.fillStyle = '#f0fdfa';
  ctx.fillRect(36, 36, width - 72, height - 72);

  // Outer & inner frames
  ctx.strokeStyle = '#0e1626';
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  ctx.strokeStyle = '#00ced1';
  ctx.lineWidth = 3;
  ctx.strokeRect(54, 54, width - 108, height - 108);

  // Top brand badge
  ctx.fillStyle = '#008182';
  ctx.font = 'bold 24px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VECTOR ADVERT ENTERPRISE', width / 2, 145);

  // Title
  ctx.fillStyle = '#0e1626';
  ctx.font = 'bold 52px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText('CERTIFICATE OF COMPLETION', width / 2, 220);

  // Divider line
  ctx.strokeStyle = '#00ced1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 160, 250);
  ctx.lineTo(width / 2 + 160, 250);
  ctx.stroke();

  // Subtitle
  ctx.fillStyle = '#475569';
  ctx.font = '24px Inter, sans-serif';
  ctx.fillText('This is to proudly certify that', width / 2, 325);

  // Intern Full Name
  const fullName =
    intern?.fullName ||
    [intern?.name?.first, intern?.name?.middle, intern?.name?.last].filter(Boolean).join(' ') ||
    'Intern';
  ctx.fillStyle = '#0e1626';
  ctx.font = 'bold 56px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(fullName, width / 2, 410);

  // Underline under name
  const nameWidth = Math.min(820, Math.max(360, ctx.measureText(fullName).width + 80));
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - nameWidth / 2, 432);
  ctx.lineTo(width / 2 + nameWidth / 2, 432);
  ctx.stroke();

  // Details lines
  const position = intern?.placement?.internshipPosition || 'Intern';
  const department = intern?.placement?.assignedDepartment || 'Operations';
  const university = intern?.academicProfile?.university;
  const startStr = formatDate(intern?.placement?.startDate, 'Start');
  const endStr = formatDate(intern?.placement?.endDate, formatDate(new Date()));

  ctx.fillStyle = '#334155';
  ctx.font = '24px Inter, sans-serif';
  ctx.fillText(
    `has successfully completed the internship program as ${position}`,
    width / 2,
    505
  );
  ctx.fillText(
    `in the ${department} Department (${startStr} – ${endStr})`,
    width / 2,
    545
  );
  if (university) {
    ctx.fillStyle = '#64748b';
    ctx.font = '20px Inter, sans-serif';
    ctx.fillText(`Academic Institution: ${university}`, width / 2, 590);
  }

  // Score & ID pill
  const resolvedScore = score !== undefined && score !== null && score !== '' ? `${score}/100` : 'Verified';
  ctx.fillStyle = '#0e1626';
  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.fillText(
    `Intern ID: ${intern?.internshipNumber || 'N/A'}   •   Evaluation Score: ${resolvedScore}`,
    width / 2,
    665
  );

  // Signatures & Date footer
  const sigY = 820;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(200, sigY);
  ctx.lineTo(500, sigY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(900, sigY);
  ctx.lineTo(1200, sigY);
  ctx.stroke();

  ctx.fillStyle = '#0e1626';
  ctx.font = 'bold 20px Inter, sans-serif';
  ctx.fillText('Program Supervisor', 350, sigY + 34);
  ctx.fillText('HR Management', 1050, sigY + 34);

  ctx.fillStyle = '#64748b';
  ctx.font = '18px Inter, sans-serif';
  ctx.fillText(`Issued: ${formatDate(new Date())}`, width / 2, sigY + 34);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    throw new Error('Failed to generate certificate image');
  }

  const safeId = (intern?.internshipNumber || 'intern').replace(/[^a-zA-Z0-9_-]/g, '_');
  return new File([blob], `certificate-${safeId}.png`, { type: 'image/png' });
}

/**
 * Opens a printable landscape Certificate of Completion window (supports Print / Save as PDF).
 */
export function printInternshipCertificate(intern, evaluation = {}) {
  const fullName =
    intern?.fullName ||
    [intern?.name?.first, intern?.name?.middle, intern?.name?.last].filter(Boolean).join(' ') ||
    'Intern';
  const position = intern?.placement?.internshipPosition || 'Intern';
  const department = intern?.placement?.assignedDepartment || 'Operations';
  const university = intern?.academicProfile?.university || '';
  const startStr = formatDate(intern?.placement?.startDate, 'Start');
  const endStr = formatDate(intern?.placement?.endDate, formatDate(new Date()));
  const issuedStr = formatDate(evaluation?.evaluationDate || new Date());
  const score =
    evaluation?.score !== undefined && evaluation?.score !== null && evaluation?.score !== ''
      ? `${evaluation.score}/100`
      : 'Verified';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Internship Certificate - ${escapeHtml(fullName)}</title>
  <style>
    @page { size: landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      background: #f8fafc;
      color: #0e1626;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
    }
    .sheet {
      width: 100%;
      max-width: 980px;
      background: #fff;
      border: 6px solid #0e1626;
      padding: 14px;
      box-shadow: 0 20px 50px rgba(14, 22, 38, 0.12);
    }
    .inner {
      border: 2px solid #00ced1;
      background: linear-gradient(135deg, #ffffff 0%, #f0fdfa 100%);
      padding: 48px 56px;
      text-align: center;
    }
    .brand {
      color: #008182;
      font-weight: 800;
      letter-spacing: 0.16em;
      font-size: 13px;
      text-transform: uppercase;
    }
    h1 {
      margin: 14px 0 10px;
      font-size: 34px;
      letter-spacing: 0.04em;
    }
    .divider {
      width: 140px;
      height: 3px;
      background: #00ced1;
      margin: 0 auto 28px;
    }
    .lead { font-size: 15px; color: #475569; margin: 0; }
    .name {
      font-size: 36px;
      font-weight: 800;
      margin: 14px auto 18px;
      padding-bottom: 10px;
      border-bottom: 2px solid #cbd5e1;
      display: inline-block;
      min-width: 340px;
    }
    .desc { font-size: 16px; line-height: 1.7; color: #334155; max-width: 680px; margin: 0 auto; }
    .uni { font-size: 13px; color: #64748b; margin-top: 8px; }
    .meta {
      margin: 26px auto 0;
      display: inline-block;
      padding: 8px 18px;
      border-radius: 999px;
      background: #ecfeff;
      border: 1px solid #a5f3fc;
      font-size: 13px;
      font-weight: 700;
      color: #0e7490;
    }
    .footer {
      margin-top: 52px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 24px;
    }
    .sig { width: 220px; border-top: 1.5px solid #94a3b8; padding-top: 8px; font-size: 13px; font-weight: 700; }
    .issued { font-size: 12px; color: #64748b; }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { box-shadow: none; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="inner">
      <div class="brand">Vector Advert Enterprise</div>
      <h1>CERTIFICATE OF COMPLETION</h1>
      <div class="divider"></div>
      <p class="lead">This is to proudly certify that</p>
      <div class="name">${escapeHtml(fullName)}</div>
      <p class="desc">
        has successfully completed the internship program as <strong>${escapeHtml(position)}</strong>
        in the <strong>${escapeHtml(department)}</strong> Department
        (${escapeHtml(startStr)} – ${escapeHtml(endStr)}).
      </p>
      ${university ? `<div class="uni">Academic Institution: ${escapeHtml(university)}</div>` : ''}
      <div class="meta">Intern ID: ${escapeHtml(intern?.internshipNumber || 'N/A')} &bull; Evaluation Score: ${escapeHtml(score)}</div>
      <div class="footer">
        <div class="sig">Program Supervisor</div>
        <div class="issued">Issued: ${escapeHtml(issuedStr)}</div>
        <div class="sig">HR Management</div>
      </div>
    </div>
  </div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=1050,height=760');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
