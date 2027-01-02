-- Donor Not Paid report
-- Calendar years, based on the EVENT the donor contributed to (not the receipt date):
-- each receipt counts for the year of its event group's StartDate (NU_EventGroups).
-- Years are counted back from the BASE YEAR: the year of the latest single-year event
-- group that has already started (StartDate <= @AsOfDate). A new calendar year whose
-- events have not begun yet does not count as a missed year.
-- Lists donors whose LAST contribution year is @BaseYear - @Years,
-- i.e. they have not contributed to any event in a later year.
-- Example: latest event 2026 (in Jan 2027 too, until the first 2027 event starts):
-- 2 years = last contributed to a 2024 event; 5 years = a 2021 event.
--
-- Exception: an event group that spans more than one calendar year (e.g. "Administration",
-- 2018 to 2039) has no single event year, so its receipts use the receipt date's year.
-- Receipts without an event group also use the receipt date's year.
--
-- @LastPaidYear (the admin page's "Last paid in year" dropdown) picks the year directly;
-- @Years is the older option and counts back from the base year.
-- @AllYears = 1 ("All years" in the dropdown): every donor who has contributed, whatever
-- their last year (no one is left out); donors who never paid still need @IncludeNeverPaid.
--
-- Extra filters (all must match): @ParishOnly, @MinTotalPaid (total MORE than), @MinReceipts
-- (receipt count MORE than). Donors who never paid count as 0 receipts and 0 paid.
--
-- Result set 1: one row per donor (summary)
-- Result set 2: all receipts of those donors (details, shown when a row is expanded)

CREATE OR ALTER PROCEDURE [dbo].[NU_sp_Report_DonorNotPaid]
    @Years            INT  = NULL,
    @AsOfDate         DATE = NULL,
    @IncludeNeverPaid BIT  = 0,
    @LastPaidYear     INT  = NULL,  -- when given, used directly instead of @Years
    @AllYears         BIT  = 0,     -- 1 = every donor who has contributed, any year
    @ParishOnly       BIT  = 0,     -- 1 = only Udyavar parish members
    @MinTotalPaid     DECIMAL(18,2) = NULL,  -- only donors whose total paid is MORE than this
    @MinReceipts      INT  = NULL   -- only donors with MORE than this many receipts
AS
BEGIN
    SET NOCOUNT ON;

    IF @AsOfDate IS NULL SET @AsOfDate = CAST(GETDATE() AS DATE);

    -- Base year: latest event year that has started (falls back to the calendar year)
    DECLARE @BaseYear INT = (
        SELECT MAX(YEAR(eg.StartDate))
        FROM NU_EventGroups eg
        WHERE ISNULL(eg.DeletedFlag, 0) = 0
          AND eg.StartDate IS NOT NULL
          AND eg.StartDate <= @AsOfDate
          AND YEAR(ISNULL(eg.EndDate, eg.StartDate)) = YEAR(eg.StartDate)
    );
    IF @BaseYear IS NULL OR @BaseYear > YEAR(@AsOfDate) SET @BaseYear = YEAR(@AsOfDate);

    -- A donor qualifies when their last contribution year is this year.
    IF @LastPaidYear IS NULL
    BEGIN
        IF @Years IS NULL OR @Years < 1 SET @Years = 1;
        SET @LastPaidYear = @BaseYear - @Years;
    END

    -- Every valid receipt with the year it counts for
    SELECT
        r.ReceiptId,
        r.DonorId,
        r.ReceiptNumber,
        r.ReceiptBook_Rno,
        r.ReceiptDate,
        r.ReceivedDate,
        r.EventGroupKey,
        eg.EventGroupName,
        eg.StartDate                                        AS EventStartDate,
        eg.EndDate                                          AS EventEndDate,
        CASE
            WHEN eg.EventGroupId IS NULL OR eg.StartDate IS NULL
              OR YEAR(ISNULL(eg.EndDate, eg.StartDate)) <> YEAR(eg.StartDate)
            THEN YEAR(r.ReceiptDate)
            ELSE YEAR(eg.StartDate)
        END                                                 AS EventYear,
        r.PaymentMode,
        ISNULL(r.CashAmount, 0)                             AS CashAmount,
        ISNULL(r.BankAmount, 0)                             AS BankAmount,
        ISNULL(r.CashAmount, 0) + ISNULL(r.BankAmount, 0)   AS Amount,
        r.ReferenceNumber,
        r.Description
    INTO #Contrib
    FROM NU_Receipts r
    LEFT JOIN NU_EventGroups eg ON eg.EventGroupId = r.EventGroupKey
    WHERE r.DeletedFlag = 0
      AND r.DonorId IS NOT NULL
      AND r.ReceiptDate <= @AsOfDate;

    ;WITH DonorTotals AS (
        SELECT
            c.DonorId,
            MIN(c.EventYear)  AS FirstEventYear,
            MAX(c.EventYear)  AS LastEventYear,
            COUNT(*)          AS ReceiptCount,
            SUM(c.Amount)     AS TotalContribution
        FROM #Contrib c
        GROUP BY c.DonorId
    ),
    LastEvent AS (
        -- The single latest event the donor contributed to: latest event start date,
        -- then latest receipt (e.g. "Film Festival 2026", not every 2026 event)
        SELECT
            t.DonorId,
            x.EventGroupName AS LastEventNames
        FROM DonorTotals t
        CROSS APPLY (
            SELECT TOP 1 ISNULL(c.EventGroupName, '(No event)') AS EventGroupName
            FROM #Contrib c
            WHERE c.DonorId = t.DonorId AND c.EventYear = t.LastEventYear
            ORDER BY c.EventStartDate DESC, c.ReceiptDate DESC, c.ReceiptId DESC
        ) x
    )
    SELECT
        d.DonorId,
        d.DonorName,
        d.MobileNumber,
        d.Email,
        COALESCE(NULLIF(d.DCity, ''), NULLIF(d.DPlace, ''))  AS City,
        t.FirstEventYear,
        t.LastEventYear,
        le.LastEventNames,
        @BaseYear - t.LastEventYear                          AS YearsSinceLastPaid,
        ISNULL(t.ReceiptCount, 0)                            AS ReceiptCount,
        ISNULL(t.TotalContribution, 0)                       AS TotalContribution
    INTO #NotPaid
    FROM NU_Donors d
    LEFT JOIN DonorTotals t ON t.DonorId = d.DonorId
    LEFT JOIN LastEvent le  ON le.DonorId = d.DonorId
    WHERE d.DeletedFlag = 0
      AND (
            (ISNULL(@AllYears, 0) = 0 AND t.LastEventYear = @LastPaidYear)
         OR (@AllYears = 1 AND t.LastEventYear IS NOT NULL)
         OR (t.LastEventYear IS NULL AND @IncludeNeverPaid = 1)
      )
      AND (ISNULL(@ParishOnly, 0) = 0 OR d.IsUdyavarParish = 1)
      AND (@MinTotalPaid IS NULL      OR ISNULL(t.TotalContribution, 0) > @MinTotalPaid)
      AND (@MinReceipts IS NULL       OR ISNULL(t.ReceiptCount, 0) > @MinReceipts);

    -- 1. Summary
    SELECT *
    FROM #NotPaid
    ORDER BY CASE WHEN LastEventYear IS NULL THEN 1 ELSE 0 END,
             LastEventYear DESC,
             DonorName;

    -- 2. Details: every contribution of those donors, latest event first
    SELECT
        c.DonorId,
        c.ReceiptId,
        c.ReceiptNumber,
        c.ReceiptBook_Rno,
        c.ReceiptDate,
        c.ReceivedDate,
        c.EventGroupName,
        c.EventStartDate,
        c.EventEndDate,
        c.EventYear,
        c.PaymentMode,
        c.CashAmount,
        c.BankAmount,
        c.Amount,
        c.ReferenceNumber,
        c.Description
    FROM #Contrib c
    INNER JOIN #NotPaid np ON np.DonorId = c.DonorId
    ORDER BY c.DonorId, c.EventYear DESC, c.EventStartDate DESC, c.ReceiptDate DESC, c.ReceiptId DESC;

    DROP TABLE #NotPaid;
    DROP TABLE #Contrib;
END;
GO
