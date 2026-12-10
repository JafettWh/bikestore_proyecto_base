import { formatCOP } from "./formatters";
import { asset } from "../config/env";
import { getPaymentMethodLabel } from "./payment-labels";

const COLORS = {
    black: [17, 18, 15],
    yellow: [255, 212, 0],
    text: [35, 38, 35],
    muted: [103, 109, 105],
    light: [246, 247, 244],
    border: [222, 225, 220],
    white: [255, 255, 255],
};
const PDF_LEFT = 14;
const PDF_RIGHT = 196;
const PDF_WIDTH = PDF_RIGHT - PDF_LEFT;

async function logoImage() {
    const image = new Image();
    image.src = asset("/assets/logo.png");
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d").drawImage(image, 0, 0);
    return { data: canvas.toDataURL("image/png"), ratio: canvas.width / canvas.height };
}

function chartImage(points) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 480;
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    const left = 150;
    const right = 34;
    const top = 74;
    const bottom = 82;
    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;
    const values = points.map((point) => Math.max(0, Number(point.total) || 0));
    const max = Math.max(1, ...values);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#11120f";
    ctx.font = "bold 23px Arial, sans-serif";
    ctx.fillText("VENTAS POR PERÍODO", left, 36);
    ctx.fillStyle = "#676d69";
    ctx.font = "15px Arial, sans-serif";
    ctx.fillText("Valor de ventas en COP", left, 58);

    if (!points.length) {
        ctx.fillStyle = "#676d69";
        ctx.textAlign = "center";
        ctx.font = "18px Arial, sans-serif";
        ctx.fillText("No hay ventas para mostrar en este período.", width / 2, height / 2);
        return canvas.toDataURL("image/png");
    }

    ctx.font = "14px Arial, sans-serif";
    for (let tick = 0; tick <= 3; tick += 1) {
        const ratio = tick / 3;
        const y = top + chartHeight - ratio * chartHeight;
        const label = formatCOP((max * ratio) || 0);
        ctx.strokeStyle = "#e6e9e5";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();
        ctx.fillStyle = "#676d69";
        ctx.textAlign = "right";
        ctx.fillText(label, left - 12, y + 5);
    }

    const slot = chartWidth / points.length;
    const barWidth = Math.max(4, Math.min(42, slot * 0.62));
    points.forEach((point, index) => {
        const value = values[index];
        const barHeight = value / max * chartHeight;
        const x = left + index * slot + (slot - barWidth) / 2;
        const y = top + chartHeight - barHeight;
        ctx.fillStyle = "#ffd400";
        ctx.fillRect(x, y, barWidth, Math.max(value ? 2 : 0, barHeight));

        const labelInterval = Math.max(1, Math.ceil(points.length / 12));
        if (index % labelInterval === 0 || index === points.length - 1) {
            ctx.fillStyle = "#353a36";
            ctx.font = "13px Arial, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(String(point.label), x + barWidth / 2, top + chartHeight + 27);
        }
    });
    return canvas.toDataURL("image/png");
}

async function pdfBase(documentTitle) {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const logo = await logoImage();

    const header = () => {
        doc.setFillColor(...COLORS.black);
        doc.rect(0, 0, 210, 35, "F");
        const logoWidth = 43;
        const logoHeight = Math.min(25, logoWidth / logo.ratio);
        doc.addImage(logo.data, "PNG", PDF_LEFT, (35 - logoHeight) / 2, logoWidth, logoHeight);
        doc.setTextColor(...COLORS.white);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.text("BIKESTORE", PDF_RIGHT, 14, { align: "right" });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(215, 218, 212);
        doc.text(documentTitle.toLocaleUpperCase("es-CO"), PDF_RIGHT, 21, { align: "right" });
        doc.setFillColor(...COLORS.yellow);
        doc.rect(0, 35, 210, 2, "F");
    };

    const addPage = () => {
        doc.addPage();
        header();
        return 48;
    };
    header();
    return { doc, addPage };
}

function addPdfFooters(doc, label) {
    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page += 1) {
        doc.setPage(page);
        doc.setDrawColor(...COLORS.border);
        doc.line(PDF_LEFT, 283, PDF_RIGHT, 283);
        doc.setTextColor(...COLORS.muted);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(label, PDF_LEFT, 289);
        doc.text(`${page} / ${pageCount}`, PDF_RIGHT, 289, { align: "right" });
    }
}

function sectionTitle(doc, text, y) {
    doc.setFillColor(...COLORS.yellow);
    doc.roundedRect(PDF_LEFT, y - 5, 2, 7, 1, 1, "F");
    doc.setTextColor(...COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(text.toLocaleUpperCase("es-CO"), PDF_LEFT + 5, y);
}

function addMetricCard(doc, x, y, width, label, value) {
    doc.setFillColor(...COLORS.light);
    doc.setDrawColor(...COLORS.border);
    doc.roundedRect(x, y, width, 25, 2, 2, "FD");
    doc.setTextColor(...COLORS.muted);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.text(label.toLocaleUpperCase("es-CO"), x + 4, y + 7);
    doc.setTextColor(...COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    const valueLines = doc.splitTextToSize(String(value), width - 8);
    doc.text(valueLines.slice(0, 2), x + 4, y + 16);
}

function invoiceTableHeader(doc, y) {
    doc.setFillColor(...COLORS.black);
    doc.roundedRect(PDF_LEFT, y, PDF_WIDTH, 9, 1.5, 1.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.yellow);
    doc.text("PRODUCTO", PDF_LEFT + 3, y + 6);
    doc.text("CANT.", 113, y + 6, { align: "right" });
    doc.text("PRECIO UNIT.", 157, y + 6, { align: "right" });
    doc.text("TOTAL", PDF_RIGHT - 3, y + 6, { align: "right" });
    return y + 9;
}

function drawInvoiceRow(doc, item, y, rowIndex) {
    const productLines = doc.splitTextToSize(String(item.name || "Producto"), 84);
    const rowHeight = Math.max(9, productLines.length * 4.5 + 3);
    doc.setFillColor(...(rowIndex % 2 === 0 ? COLORS.light : COLORS.white));
    doc.rect(PDF_LEFT, y, PDF_WIDTH, rowHeight, "F");
    doc.setTextColor(...COLORS.text);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(productLines, PDF_LEFT + 3, y + 5);
    doc.text(String(item.qty), 113, y + 5, { align: "right" });
    doc.text(formatCOP(item.price), 157, y + 5, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text(formatCOP(Number(item.qty) * Number(item.price)), PDF_RIGHT - 3, y + 5, { align: "right" });
    doc.setDrawColor(...COLORS.border);
    doc.line(PDF_LEFT, y + rowHeight, PDF_RIGHT, y + rowHeight);
    return y + rowHeight;
}

export async function downloadInvoice(record) {
    const { doc, addPage } = await pdfBase("Comprobante de compra");
    doc.setTextColor(...COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("Comprobante de compra", PDF_LEFT, 49);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.muted);
    doc.text("Resumen de la transacción y productos adquiridos", PDF_LEFT, 55);

    doc.setFillColor(...COLORS.light);
    doc.roundedRect(PDF_LEFT, 62, PDF_WIDTH, 16, 2, 2, "F");
    doc.setTextColor(...COLORS.muted);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.text("REFERENCIA", PDF_LEFT + 4, 68);
    doc.text("FECHA", 91, 68);
    doc.text("ESTADO", PDF_RIGHT - 4, 68, { align: "right" });
    doc.setTextColor(...COLORS.text);
    doc.setFontSize(9);
    doc.text(String(record.orderNumber || `BS-${record.id}`), PDF_LEFT + 4, 74);
    doc.text(String(record.date || record.createdAt || "No disponible"), 91, 74);
    doc.text(String(record.status || "Pagado"), PDF_RIGHT - 4, 74, { align: "right" });

    sectionTitle(doc, "Datos del cliente", 89);
    doc.setFillColor(...COLORS.light);
    doc.roundedRect(PDF_LEFT, 94, PDF_WIDTH, 39, 2, 2, "F");
    const fields = [
        { label: "CLIENTE", value: record.customerName || "No registrado", x: 18, y: 102, width: 82 },
        { label: "CORREO", value: record.email || "No registrado", x: 18, y: 119, width: 82 },
        { label: "TELÉFONO", value: record.phone || "No registrado", x: 108, y: 102, width: 82 },
        { label: "DIRECCIÓN", value: [record.address, record.city].filter(Boolean).join(" · ") || "No registrada", x: 108, y: 119, width: 82 },
    ];
    fields.forEach(({ label, value, x, y, width }) => {
        doc.setTextColor(...COLORS.muted);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.text(label, x, y);
        doc.setTextColor(...COLORS.text);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(doc.splitTextToSize(String(value), width), x, y + 5);
    });

    let paymentY = 142;
    sectionTitle(doc, "Pago", paymentY);
    paymentY += 7;
    const payments = record.payments?.length
        ? record.payments.map((payment) => {
            const bank = payment.bankName ? ` · ${payment.bankName}` : "";
            return `${getPaymentMethodLabel(payment.method)}: ${formatCOP(payment.amount)}${bank}`;
        })
        : [`Método: ${getPaymentMethodLabel(record.paymentMethod)}`];
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.text);
    payments.forEach((payment) => {
        const lines = doc.splitTextToSize(payment, PDF_WIDTH - 4);
        doc.text(lines, PDF_LEFT + 2, paymentY);
        paymentY += lines.length * 4 + 2;
    });

    let y = paymentY + 3;
    sectionTitle(doc, "Detalle de productos", y);
    y = invoiceTableHeader(doc, y + 5);
    for (const [index, item] of (record.items || []).entries()) {
        const rowHeight = Math.max(9, doc.splitTextToSize(String(item.name || "Producto"), 84).length * 4.5 + 3);
        if (y + rowHeight > 254) {
            y = addPage();
            sectionTitle(doc, "Detalle de productos (continuación)", y);
            y = invoiceTableHeader(doc, y + 5);
        }
        y = drawInvoiceRow(doc, item, y, index);
    }

    const tax = Math.max(0, Number(record.total || 0) - Number(record.subtotal || 0));
    if (y + 43 > 272) y = addPage();
    y += 7;
    const totalsX = 113;
    const totalsWidth = PDF_RIGHT - totalsX;
    doc.setFillColor(...COLORS.light);
    doc.roundedRect(totalsX, y, totalsWidth, 34, 2, 2, "F");
    const totalRows = [
        ["Precio base de productos", formatCOP(record.subtotal)],
        ["IVA (19%)", formatCOP(tax)],
    ];
    totalRows.forEach(([label, amount], index) => {
        const rowY = y + 8 + index * 7;
        doc.setTextColor(...COLORS.muted);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(label, totalsX + 4, rowY);
        doc.text(amount, PDF_RIGHT - 4, rowY, { align: "right" });
    });
    doc.setDrawColor(...COLORS.border);
    doc.line(totalsX + 4, y + 21, PDF_RIGHT - 4, y + 21);
    doc.setTextColor(...COLORS.text);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("TOTAL PAGADO", totalsX + 4, y + 29);
    doc.text(formatCOP(record.total), PDF_RIGHT - 4, y + 29, { align: "right" });

    const disclaimerY = Math.min(273, y + 42);
    doc.setTextColor(...COLORS.muted);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7);
    doc.text(
        doc.splitTextToSize("Documento informativo de compra. No constituye una factura electrónica emitida ni validada por la DIAN.", PDF_WIDTH),
        PDF_LEFT,
        disclaimerY
    );
    addPdfFooters(doc, "BikeStore · Comprobante informativo");
    doc.save(`BikeStore-${record.orderNumber || record.id}.pdf`);
}

function styleTable(sheet, headerRow, startColumn, endColumn, lastRow) {
    const header = sheet.getRow(headerRow);
    header.height = 26;
    for (let column = startColumn; column <= endColumn; column += 1) {
        const cell = header.getCell(column);
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF11120F" } };
        cell.font = { bold: true, color: { argb: "FFFFD400" }, size: 10 };
        cell.alignment = { vertical: "middle", wrapText: true };
        cell.border = { bottom: { style: "medium", color: { argb: "FFFFD400" } } };
    }
    for (let rowNumber = headerRow + 1; rowNumber <= lastRow; rowNumber += 1) {
        const row = sheet.getRow(rowNumber);
        row.height = 22;
        for (let column = startColumn; column <= endColumn; column += 1) {
            const cell = row.getCell(column);
            cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: rowNumber % 2 === 0 ? "FFF4F5F2" : "FFFFFFFF" },
            };
            cell.font = { color: { argb: "FF232623" }, size: 10 };
            cell.alignment = { vertical: "middle", wrapText: true };
            cell.border = { bottom: { style: "hair", color: { argb: "FFDEE1DC" } } };
        }
    }
    if (lastRow > headerRow) {
        sheet.autoFilter = {
            from: { row: headerRow, column: startColumn },
            to: { row: lastRow, column: endColumn },
        };
    }
}

function styleMergedRow(sheet, rowNumber, lastColumn, value, fill, fontColor, fontSize) {
    const row = sheet.getRow(rowNumber);
    row.height = fontSize > 12 ? 30 : 24;
    for (let column = 1; column <= lastColumn; column += 1) {
        row.getCell(column).fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
    }
    sheet.mergeCells(rowNumber, 1, rowNumber, lastColumn);
    const cell = row.getCell(1);
    cell.value = value;
    cell.font = { bold: true, color: { argb: fontColor }, size: fontSize };
    cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
}

function styleMetricCard(sheet, startColumn, endColumn, label, value, numberFormat) {
    if (startColumn < endColumn) {
        sheet.mergeCells(5, startColumn, 5, endColumn);
        sheet.mergeCells(6, startColumn, 6, endColumn);
    }
    const labelCell = sheet.getRow(5).getCell(startColumn);
    const valueCell = sheet.getRow(6).getCell(startColumn);
    labelCell.value = label.toLocaleUpperCase("es-CO");
    labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF11120F" } };
    labelCell.font = { bold: true, color: { argb: "FFFFD400" }, size: 9 };
    labelCell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    valueCell.value = value;
    valueCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F5F2" } };
    valueCell.font = { bold: true, color: { argb: "FF11120F" }, size: 12 };
    valueCell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    if (numberFormat) valueCell.numFmt = numberFormat;
    valueCell.border = { bottom: { style: "medium", color: { argb: "FFFFD400" } } };
}

async function downloadReportExcel(report, generatedAt, chart) {
    const { Workbook } = await import("exceljs");
    const workbook = new Workbook();
    workbook.creator = "BikeStore";
    workbook.subject = "Métricas, ventas y pedidos";
    workbook.title = "BikeStore · Reporte de métricas";
    workbook.created = generatedAt;

    const summary = workbook.addWorksheet("Resumen", {
        properties: { tabColor: { argb: "FFFFD400" } },
        views: [{ state: "frozen", ySplit: 3 }],
    });
    summary.columns = [
        { width: 34 }, { width: 14 }, { width: 18 }, { width: 3 },
        { width: 20 }, { width: 20 }, { width: 20 }, { width: 20 },
    ];
    styleMergedRow(summary, 1, 8, "", "FF11120F", "FFFFFFFF", 14);
    summary.getRow(1).height = 58;
    const logo = await logoImage();
    summary.addImage(workbook.addImage({ base64: logo.data, extension: "png" }), {
        tl: { col: 0.15, row: 0.08 },
        ext: { width: 150, height: 150 / logo.ratio },
    });
    styleMergedRow(summary, 2, 8, "MÉTRICAS Y RENDIMIENTO", "FFFFD400", "FF11120F", 13);
    styleMergedRow(
        summary,
        3,
        8,
        `Período: ${report.periodLabel}  ·  Categoría: ${report.section}  ·  Generado: ${generatedAt.toLocaleString("es-CO")}`,
        "FFF4F5F2",
        "FF676D69",
        9
    );
    summary.getRow(5).height = 23;
    summary.getRow(6).height = 34;
    styleMetricCard(summary, 1, 2, "Ventas de productos · COP", Number(report.sales) || 0, '"$"#,##0');
    styleMetricCard(summary, 3, 3, "Pedidos pagados", Number(report.orderCount) || 0, "#,##0");
    styleMetricCard(summary, 4, 5, "Promedio por pedido · COP", Number(report.averageOrder) || 0, '"$"#,##0');
    styleMetricCard(summary, 6, 8, "Categoría", report.section, null);

    styleMergedRow(summary, 8, 3, "PRODUCTOS MÁS VENDIDOS", "FF11120F", "FFFFD400", 10);
    summary.getRow(9).values = ["Producto", "Unidades", "Ventas COP"];
    const topProducts = report.topProducts || [];
    topProducts.forEach((product) => summary.addRow([
        product.name,
        Number(product.quantity),
        Number(product.sales),
    ]));
    if (!topProducts.length) summary.addRow(["Sin ventas en el período", 0, 0]);
    styleTable(summary, 9, 1, 3, summary.rowCount);
    for (let rowNumber = 10; rowNumber <= summary.rowCount; rowNumber += 1) {
        summary.getCell(`B${rowNumber}`).numFmt = "#,##0";
        summary.getCell(`C${rowNumber}`).numFmt = '"$"#,##0';
    }
    summary.addImage(workbook.addImage({ base64: chart, extension: "png" }), {
        tl: { col: 4, row: 8.7 },
        ext: { width: 620, height: 248 },
    });
    summary.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 1 };
    summary.pageSetup.printArea = "A1:H24";

    const sales = workbook.addWorksheet("Ventas por período", {
        properties: { tabColor: { argb: "FF4D7B5B" } },
        views: [{ state: "frozen", ySplit: 4 }],
    });
    sales.columns = [{ width: 24 }, { width: 24 }];
    styleMergedRow(sales, 1, 2, "VENTAS POR PERÍODO", "FF11120F", "FFFFD400", 13);
    styleMergedRow(sales, 2, 2, `Período del reporte: ${report.periodLabel}`, "FFF4F5F2", "FF676D69", 9);
    sales.getRow(4).values = ["Día / mes", "Ventas COP"];
    (report.salesSeries || []).forEach((point) => sales.addRow([point.label, Number(point.sales) || 0]));
    if (!(report.salesSeries || []).length) sales.addRow(["Sin ventas en el período", 0]);
    styleTable(sales, 4, 1, 2, sales.rowCount);
    for (let rowNumber = 5; rowNumber <= sales.rowCount; rowNumber += 1) {
        sales.getCell(`B${rowNumber}`).numFmt = '"$"#,##0';
    }
    sales.getColumn(2).alignment = { horizontal: "right", vertical: "middle" };
    sales.pageSetup = { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };

    const detail = workbook.addWorksheet("Detalle de pedidos", {
        properties: { tabColor: { argb: "FF353A36" } },
        views: [{ state: "frozen", ySplit: 4 }],
    });
    detail.columns = [
        { width: 17 }, { width: 21 }, { width: 26 }, { width: 32 }, { width: 34 },
        { width: 11 }, { width: 21 }, { width: 20 }, { width: 22 }, { width: 21 },
    ];
    styleMergedRow(detail, 1, 10, "DETALLE DE PEDIDOS PAGADOS", "FF11120F", "FFFFD400", 13);
    styleMergedRow(detail, 2, 10, `Período: ${report.periodLabel}  ·  Categoría: ${report.section}`, "FFF4F5F2", "FF676D69", 9);
    detail.getRow(4).values = [
        "Referencia", "Fecha", "Cliente", "Correo", "Producto", "Cantidad",
        "Precio unitario COP", "Sección", "Categoría", "Total línea COP",
    ];
    (report.orderDetails || []).forEach((row) => {
        const createdAt = new Date(row.createdAt);
        detail.addRow([
            row.orderNumber,
            Number.isNaN(createdAt.getTime()) ? String(row.createdAt || "") : createdAt,
            row.customerName,
            row.email,
            row.productName,
            Number(row.quantity),
            Number(row.unitPrice),
            row.section,
            row.category,
            Number(row.quantity) * Number(row.unitPrice),
        ]);
    });
    if (!(report.orderDetails || []).length) detail.addRow(["Sin pedidos para mostrar"]);
    styleTable(detail, 4, 1, 10, detail.rowCount);
    for (let rowNumber = 5; rowNumber <= detail.rowCount; rowNumber += 1) {
        detail.getCell(`B${rowNumber}`).numFmt = "dd/mm/yyyy hh:mm";
        detail.getCell(`F${rowNumber}`).numFmt = "#,##0";
        detail.getCell(`G${rowNumber}`).numFmt = '"$"#,##0';
        detail.getCell(`J${rowNumber}`).numFmt = '"$"#,##0';
    }
    detail.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
    detail.pageSetup.printTitleRows = "1:4";

    const buffer = await workbook.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `BikeStore-reporte-${generatedAt.toISOString().slice(0, 10)}.xlsx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportReport(format, report) {
    const period = report.period || {};
    const periodLabel = period.month
        ? `${String(period.month).padStart(2, "0")}/${period.year}`
        : String(period.year || "");
    const generatedAt = new Date();
    const generatedText = generatedAt.toLocaleString("es-CO");
    const series = (report.salesSeries || []).map((point) => ({
        label: point.label,
        total: Number(point.sales) || 0,
    }));
    const chart = chartImage(series);

    if (format === "PDF") {
        const { doc, addPage } = await pdfBase("Reporte de rendimiento");
        doc.setTextColor(...COLORS.text);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(18);
        doc.text("Resumen de métricas y rendimiento", PDF_LEFT, 49);
        doc.setTextColor(...COLORS.muted);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(`Período: ${periodLabel}   ·   Categoría: ${report.section}`, PDF_LEFT, 56);

        const cardGap = 4;
        const cardWidth = (PDF_WIDTH - cardGap * 2) / 3;
        const metrics = [
            ["VENTAS DE PRODUCTOS", formatCOP(report.sales)],
            ["PEDIDOS PAGADOS", Number(report.orderCount) || 0],
            ["PROMEDIO POR PEDIDO", formatCOP(report.averageOrder)],
        ];
        metrics.forEach(([label, value], index) => {
            addMetricCard(doc, PDF_LEFT + index * (cardWidth + cardGap), 64, cardWidth, label, value);
        });

        let y = 103;
        sectionTitle(doc, "Productos más vendidos", y);
        y += 6;
        doc.setFillColor(...COLORS.black);
        doc.roundedRect(PDF_LEFT, y, PDF_WIDTH, 8, 1.5, 1.5, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...COLORS.yellow);
        doc.text("#", PDF_LEFT + 3, y + 5.5);
        doc.text("PRODUCTO", PDF_LEFT + 14, y + 5.5);
        doc.text("UNIDADES", 148, y + 5.5, { align: "right" });
        doc.text("VENTAS COP", PDF_RIGHT - 3, y + 5.5, { align: "right" });
        y += 8;

        const products = report.topProducts || [];
        if (!products.length) {
            doc.setFillColor(...COLORS.light);
            doc.rect(PDF_LEFT, y, PDF_WIDTH, 10, "F");
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8);
            doc.setTextColor(...COLORS.muted);
            doc.text("No hay productos vendidos en este período.", PDF_LEFT + 3, y + 6.5);
            y += 10;
        }
        for (const [index, product] of products.entries()) {
            const nameLines = doc.splitTextToSize(String(product.name), 103);
            const rowHeight = Math.max(9, nameLines.length * 4.5 + 3);
            if (y + rowHeight > 158) {
                y = addPage();
                sectionTitle(doc, "Productos más vendidos (continuación)", y);
                y += 6;
            }
            doc.setFillColor(...(index % 2 === 0 ? COLORS.light : COLORS.white));
            doc.rect(PDF_LEFT, y, PDF_WIDTH, rowHeight, "F");
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8);
            doc.setTextColor(...COLORS.text);
            doc.text(String(index + 1), PDF_LEFT + 3, y + 5.5);
            doc.text(nameLines, PDF_LEFT + 14, y + 5);
            doc.text(String(product.quantity), 148, y + 5.5, { align: "right" });
            doc.setFont("helvetica", "bold");
            doc.text(formatCOP(product.sales), PDF_RIGHT - 3, y + 5.5, { align: "right" });
            y += rowHeight;
        }

        if (y + 88 > 273) y = addPage();
        y += 8;
        sectionTitle(doc, "Ventas por día o mes (COP)", y);
        doc.addImage(chart, "PNG", PDF_LEFT, y + 6, PDF_WIDTH, 72);
        doc.setTextColor(...COLORS.muted);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(`Generado: ${generatedText}`, PDF_LEFT, Math.min(273, y + 84));
        addPdfFooters(doc, "BikeStore · Reporte administrativo");
        doc.save(`BikeStore-reporte-${generatedAt.toISOString().slice(0, 10)}.pdf`);
        return;
    }

    await downloadReportExcel({
        ...report,
        periodLabel,
        section: report.section || "Todas",
    }, generatedAt, chart);
}
