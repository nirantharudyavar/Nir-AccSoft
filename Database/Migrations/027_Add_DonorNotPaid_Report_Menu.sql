-- Adds the "Donors Not Paid" report under the Reports menu.
-- Admin sees it automatically; grant other users access from Admin > User Permissions.

IF NOT EXISTS (SELECT 1 FROM NU_Menus WHERE MenuRoute = '/reports/donor-not-paid' AND DeletedFlag = 0)
BEGIN
    DECLARE @ReportsId INT = (SELECT TOP 1 MenuId FROM NU_Menus
                              WHERE ParentMenuId IS NULL AND MenuName = 'Reports' AND DeletedFlag = 0);
    DECLARE @NextOrder INT = (SELECT ISNULL(MAX(DisplayOrder), 0) + 1 FROM NU_Menus
                              WHERE ParentMenuId = @ReportsId AND DeletedFlag = 0);

    INSERT INTO NU_Menus (ParentMenuId, MenuName, MenuRoute, MenuIcon, DisplayOrder)
    VALUES (@ReportsId, 'Donors Not Paid', '/reports/donor-not-paid', 'person_off', @NextOrder);
END
GO
