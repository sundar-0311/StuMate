"""Makes the two test reports with Microsoft Word (Windows, needs pywin32). Run only to change them.
Make one file: python tests/make-files.py messy"""
import os, struct, sys, zlib
import win32com.client as w32

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
LEFT, CENTER, RIGHT, JUSTIFY, PAGE, SECTION = 0, 1, 2, 3, 7, 2
WORDS = ('The system reads the values from each sensor and stores them in a local database before they are shown to the farmer. '
         'Earlier methods needed a person to visit the field every day, which was slow and gave results that were hard to compare. ')

def png(path):
    rows = b''.join(b'\0' + bytes([40 + y, 120, 200]) * 120 for y in range(60))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 120, 60, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b''))

app = w32.DispatchEx('Word.Application'); app.Visible = False; app.DisplayAlerts = 0
class Doc:
    def __init__(self): self.d = app.Documents.Add(); self.first = True
    def add(self, text='', style=None, font=None, size=None, bold=None, italic=None, align=None, line=None, before=None, after=None, indent=None, color=None):
        if not self.first: self.d.Content.InsertParagraphAfter()
        self.first = False
        p = self.d.Paragraphs(self.d.Paragraphs.Count); r = p.Range
        p.Format.Reset(); r.Font.Reset(); r.ListFormat.RemoveNumbers()
        p.Style = style or 'Normal'
        if text: r.InsertBefore(text)
        r = self.d.Paragraphs(self.d.Paragraphs.Count).Range
        for k, v in (('Name', font), ('Size', size), ('Bold', bold), ('Italic', italic), ('Color', color)):
            if v is not None: setattr(r.Font, k, v)
        f = r.ParagraphFormat
        for k, v in (('Alignment', align), ('SpaceBefore', before), ('SpaceAfter', after), ('FirstLineIndent', indent)):
            if v is not None: setattr(f, k, v)
        if line: f.LineSpacingRule = 5; f.LineSpacing = 12 * line
        return r
    def end(self): r = self.d.Content; r.Collapse(0); return r
    def brk(self, kind=PAGE): self.end().InsertBreak(kind)
    def table(self, rows):
        self.add(); t = self.d.Tables.Add(self.d.Paragraphs(self.d.Paragraphs.Count).Range, len(rows), len(rows[0])); t.Borders.Enable = True
        for i, row in enumerate(rows):
            for j, c in enumerate(row): t.Cell(i + 1, j + 1).Range.Text = c
        return t
    def save(self, name):
        self.d.RemoveDocumentInformation(8)
        self.d.SaveAs2(os.path.join(HERE, name), 12); self.d.Close(False)

def sample():
    s = Doc(); d = s.d; ps = d.PageSetup
    ps.PageWidth, ps.PageHeight, ps.LeftMargin, ps.RightMargin, ps.TopMargin, ps.BottomMargin = 595.3, 841.9, 108, 72, 72, 72
    T = 'Times New Roman'
    def style(n, size, **k):
        x = d.Styles(n); x.Font.Name = T; x.Font.Size = size; x.Font.Bold = k.get('bold', False); x.Font.Italic = k.get('italic', False); x.Font.Color = 0
        f = x.ParagraphFormat; f.Alignment = k.get('align', LEFT); f.SpaceBefore = k.get('before', 0); f.SpaceAfter = k.get('after', 6); f.LineSpacingRule = 1; f.FirstLineIndent = k.get('indent', 0); f.PageBreakBefore = k.get('page', False)
    style('Normal', 12, align=JUSTIFY, indent=36); style('Heading 1', 16, bold=True, align=CENTER, after=12, page=True); style('Heading 2', 14, bold=True, before=12); style('Heading 3', 12, bold=True, italic=True, before=6); style('Caption', 10, bold=True, align=CENTER)
    s.add('SMART ATTENDANCE USING RFID', size=20, bold=True, align=CENTER, indent=0); s.add('A PROJECT REPORT', size=14, bold=True, align=CENTER, indent=0); s.add('Submitted by A. Student', align=CENTER, indent=0)
    s.add('ABSTRACT', 'Heading 1'); s.add(WORDS * 2); s.add('ACKNOWLEDGEMENT', 'Heading 1'); s.add(WORDS)
    s.add('TABLE OF CONTENTS', 'Heading 1'); s.add(); toc = d.Paragraphs(d.Paragraphs.Count).Range; d.TablesOfContents.Add(toc, True, 1, 3)
    s.brk(SECTION); s.first = True
    s.add('CHAPTER 1 INTRODUCTION', 'Heading 1'); s.add('1.1 Background', 'Heading 2'); s.add(WORDS * 2); s.add('1.1.1 Scope', 'Heading 3'); s.add(WORDS * 2)
    s.add('Table 1.1 Parts used', 'Caption'); t = s.table([['Part', 'Count'], ['Reader', '2'], ['Tag', '60']]); t.Range.Font.Size = 11; t.Range.ParagraphFormat.FirstLineIndent = 0
    s.first = False; s.add('CHAPTER 2 DESIGN', 'Heading 1'); s.add('2.1 Block diagram', 'Heading 2'); s.add(WORDS * 2); s.add('Figure 2.1 Block diagram of the system', 'Caption')
    s.add('REFERENCES', 'Heading 1'); s.add('[1] A. Kumar, "RFID in schools", 2021.', indent=-28, align=JUSTIFY).ParagraphFormat.LeftIndent = 28
    d.TablesOfContents(1).Update()
    for i, fmt in ((1, 2), (2, 0)):
        f = d.Sections(i).Footers(1); f.LinkToPrevious = False if i > 1 else f.LinkToPrevious
        f.PageNumbers.NumberStyle = fmt; f.PageNumbers.RestartNumberingAtSection = True; f.PageNumbers.StartingNumber = 1
        f.Range.Fields.Add(f.Range, 33); f.Range.ParagraphFormat.Alignment = CENTER; f.Range.ParagraphFormat.FirstLineIndent = 0
    s.save('sample.docx')

def messy():
    s = Doc(); d = s.d; pic = os.path.join(HERE, 'pic.png'); png(pic)
    s.add('SMART IRRIGATION SYSTEM', size=26, bold=True, align=CENTER, font='Arial', color=0x800000); s.add('A PROJECT REPORT', size=16, bold=True, align=CENTER); s.add('Submitted by', align=CENTER); s.add('R. STUDENT', bold=True, align=CENTER); s.brk(); s.first = True
    s.add('Abstract', bold=True, size=15, align=CENTER); s.add(WORDS * 2, font='Arial', size=12); s.brk(); s.first = True
    s.add('CONTENTS', bold=True, size=15, align=CENTER); s.add('CHAPTER 1 INTRODUCTION\t1'); s.add('1.1 Overview\t1'); s.add('CHAPTER 2 METHOD\t3'); s.brk(); s.first = True
    s.add('CHAPTER 1', bold=True, size=15, align=CENTER); s.add('INTRODUCTION', bold=True, size=15, align=CENTER)
    s.add('1.1 Overview', bold=True, size=13)
    r = s.add(WORDS * 2, font='Calibri', size=11); r.Words(3).Font.Bold = True; r.Words(8).Font.Italic = True
    s.add('Water needed is H2O and the area is 5 m2.', font='Verdana', size=10, line=1.15)
    r = d.Paragraphs(d.Paragraphs.Count).Range; i = r.Text.index('H2O') + 1; d.Range(r.Start + i, r.Start + i + 1).Font.Subscript = True; d.Range(r.End - 3, r.End - 2).Font.Superscript = True
    s.add(WORDS, font='Arial', size=12, color=0xCC6600, align=JUSTIFY, line=2)
    s.add('Problem statement', bold=True, size=13); s.add(WORDS * 2); s.add('Advantages:', bold=True)
    for x in ('Saves water', 'Works without a network', 'Needs little power'): s.add(x, 'List Bullet', font='Arial')
    s.add('More at the project page', font='Arial', size=12); r = d.Paragraphs(d.Paragraphs.Count).Range; d.Hyperlinks.Add(d.Range(r.End - 13, r.End - 1), 'https://example.com/')
    for _ in range(4): s.add()
    s.add('CHAPTER 2', bold=True, size=15, align=CENTER); s.add('METHOD', bold=True, size=15, align=CENTER)
    s.add('2.1 Block diagram', bold=True, size=13); r = s.add(WORDS * 2, font='Arial', size=12); d.Footnotes.Add(d.Range(r.End - 1, r.End - 1)).Range.Text = 'Measured in May'
    s.add('', align=LEFT); d.InlineShapes.AddPicture(pic, False, True, d.Paragraphs(d.Paragraphs.Count).Range); s.add('Fig 2.1: Block diagram', italic=True, size=9); s.add('Figure 2.1 shows the parts and how they are joined.', font='Arial')
    s.add('2.3 Results', bold=True, size=13); s.add('Table 2.1: Readings', size=9); t = s.table([['Day', 'Moisture'], ['1', '41%'], ['2', '38%']]); t.Rows(1).Range.Font.Bold = True; s.first = False
    s.add('E=mc^2', align=CENTER); r = d.Paragraphs(d.Paragraphs.Count).Range; r.MoveEnd(1, -1); d.OMaths.Add(r); d.OMaths(1).BuildUp()
    r = s.add(WORDS, font='Arial'); d.Comments.Add(r.Words(2), 'Check this')
    s.add('REFERENCES', bold=True, size=15, align=CENTER); s.add('[1] B. Rao, "Watering crops", 2020.', font='Arial'); s.add('[2] C. Iyer, "Soil sensors", 2022.', font='Calibri')
    s.save('messy.docx'); os.remove(pic)
def styled():
    # Automatic heading numbers, a real contents page, own footer text, a sideways page, tracked changes and a Tamil font
    s = Doc(); d = s.d
    s.add('CONTENTS', bold=True, align=CENTER); s.add(); d.TablesOfContents.Add(d.Paragraphs(d.Paragraphs.Count).Range, True, 1, 3)
    s.add('Introduction', 'Heading 1'); s.add(WORDS * 2); s.add('Aim', 'Heading 2'); s.add(WORDS)
    s.add('Results', 'Heading 1'); s.add(WORDS); s.add('Speed', 'Heading 2'); s.add(WORDS)
    g = d.ListTemplates.Add(True, 'headings')
    for i, fmt in ((1, '%1'), (2, '%1.%2')): l = g.ListLevels(i); l.NumberFormat = fmt; l.NumberStyle = 0; l.LinkedStyle = f'Heading {i}'
    [d.Paragraphs(i).Range.ListFormat.ApplyListTemplate(g, True) for i in range(1, d.Paragraphs.Count + 1) if d.Paragraphs(i).OutlineLevel == 1 and d.Paragraphs(i).Range.Text.startswith('Introduction')]
    s.add('jkpo;', font='Bamini', size=12); s.add('print("hello")', font='Courier New', size=9)
    s.brk(SECTION); s.first = True; s.add('A wide table goes here'); d.Sections(2).PageSetup.Orientation = 1
    d.Sections(1).Footers(1).Range.Text = 'Department of ECE'
    d.TablesOfContents(1).Update(); d.TrackRevisions = True; s.add('Added later'); d.TrackRevisions = False
    s.save('styled.docx')
try:
    for make in (sample, messy, styled):
        if len(sys.argv) < 2 or make.__name__ in sys.argv: make()
finally: app.Quit(False)
