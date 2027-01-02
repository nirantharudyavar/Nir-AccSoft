-- Donor master: list with filters
-- Every donor (not deleted) with their receipt count and total paid, filtered by:
--   @NeverPaid    = 1  : only donors with no receipt at all
--   @ParishOnly   = 1  : only Udyavar parish members
--   @MinTotalPaid      : only donors whose total paid is MORE than this amount
--   @MinReceipts       : only donors with MORE than this many receipts
-- Filters left NULL / 0 are not applied; all given filters must match (AND).
-- Receipts counted: NU_Receipts not deleted; amount = cash + bank (as in the reports).

CREATE OR ALTER PROCEDURE [dbo].[NU_sp_Donor_Search]
    @NeverPaid    BIT           = 0,
    @ParishOnly   BIT           = 0,
    @MinTotalPaid DECIMAL(18,2) = NULL,
    @MinReceipts  INT           = NULL
AS
BEGIN
    SET NOCOUNT ON;

    ;WITH Paid AS (
        SELECT
            r.DonorId,
            COUNT(*)                                                 AS ReceiptCount,
            SUM(ISNULL(r.CashAmount, 0) + ISNULL(r.BankAmount, 0))   AS TotalPaid,
            MAX(r.ReceiptDate)                                       AS LastReceiptDate
        FROM NU_Receipts r
        WHERE r.DeletedFlag = 0
          AND r.DonorId IS NOT NULL
        GROUP BY r.DonorId
    )
    SELECT
        d.DonorId, d.DonorName, d.MobileNumber, d.DPlace, d.DAddr1, d.DAddr2, d.DAddr3,
        d.DCity, d.DState, d.IsUdyavarParish, d.PANNumber, d.Email, d.Remarks, d.IsActive,
        ISNULL(p.ReceiptCount, 0)  AS ReceiptCount,
        ISNULL(p.TotalPaid, 0)     AS TotalPaid,
        p.LastReceiptDate
    FROM NU_Donors d
    LEFT JOIN Paid p ON p.DonorId = d.DonorId
    WHERE d.DeletedFlag = 0
      AND (ISNULL(@NeverPaid, 0) = 0  OR p.DonorId IS NULL)
      AND (ISNULL(@ParishOnly, 0) = 0 OR d.IsUdyavarParish = 1)
      AND (@MinTotalPaid IS NULL      OR ISNULL(p.TotalPaid, 0) > @MinTotalPaid)
      AND (@MinReceipts IS NULL       OR ISNULL(p.ReceiptCount, 0) > @MinReceipts)
    ORDER BY d.DonorName;
END;
GO
