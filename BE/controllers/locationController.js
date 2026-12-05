const NATIONS = [
    { nationId: 1, nationName: 'Kinh' },
    { nationId: 2, nationName: 'Tày' },
    { nationId: 3, nationName: 'Thái' },
    { nationId: 4, nationName: 'Mường' },
    { nationId: 5, nationName: 'Khmer' },
    { nationId: 6, nationName: 'Hoa' },
    { nationId: 7, nationName: 'Nùng' },
    { nationId: 8, nationName: "H'Mông" },
    { nationId: 9, nationName: 'Dao' },
    { nationId: 10, nationName: 'Gia Rai' },
    { nationId: 11, nationName: 'Ê Đê' },
    { nationId: 12, nationName: 'Ba Na' },
    { nationId: 13, nationName: 'Chăm' },
    { nationId: 14, nationName: 'Cơ Tu' }
];

const PROVINCES = [
    { provinceId: 48, provinceName: 'Thành phố Đà Nẵng' },
    { provinceId: 1, provinceName: 'Thành phố Hà Nội' },
    { provinceId: 79, provinceName: 'Thành phố Hồ Chí Minh' },
    { provinceId: 46, provinceName: 'Thành phố Huế' },
    { provinceId: 49, provinceName: 'Tỉnh Quảng Nam' },
    { provinceId: 42, provinceName: 'Tỉnh Hà Tĩnh' }
];

const DISTRICTS = [
    // Đà Nẵng (48)
    { districtId: 493, provinceId: 48, districtName: 'Quận Sơn Trà' },
    { districtId: 492, provinceId: 48, districtName: 'Quận Hải Châu' },
    { districtId: 491, provinceId: 48, districtName: 'Quận Thanh Khê' },
    { districtId: 490, provinceId: 48, districtName: 'Quận Liên Chiểu' },
    { districtId: 494, provinceId: 48, districtName: 'Quận Ngũ Hành Sơn' },
    { districtId: 495, provinceId: 48, districtName: 'Quận Cẩm Lệ' },
    { districtId: 497, provinceId: 48, districtName: 'Huyện Hòa Vang' },
    // Hà Nội (1)
    { districtId: 1, provinceId: 1, districtName: 'Quận Ba Đình' },
    { districtId: 2, provinceId: 1, districtName: 'Quận Hoàn Kiếm' },
    { districtId: 5, provinceId: 1, districtName: 'Quận Cầu Giấy' },
    // TP.HCM (79)
    { districtId: 760, provinceId: 79, districtName: 'Quận 1' },
    { districtId: 769, provinceId: 79, districtName: 'Thành phố Thủ Đức' },
    { districtId: 770, provinceId: 79, districtName: 'Quận 3' },
    // Huế (46)
    { districtId: 474, provinceId: 46, districtName: 'Quận Thuận Hóa' },
    { districtId: 475, provinceId: 46, districtName: 'Quận Phú Xuân' },
    // Quảng Nam (49)
    { districtId: 502, provinceId: 49, districtName: 'Thành phố Tam Kỳ' },
    { districtId: 503, provinceId: 49, districtName: 'Thành phố Hội An' },
    // Hà Tĩnh (42)
    { districtId: 436, provinceId: 42, districtName: 'Thành phố Hà Tĩnh' },
    { districtId: 446, provinceId: 42, districtName: 'Huyện Cẩm Xuyên' }
];

const WARDS = [
    // Sơn Trà (493)
    { wardId: 20263, districtId: 493, wardName: 'Phường An Hải Bắc' },
    { wardId: 20266, districtId: 493, wardName: 'Phường Phước Mỹ' },
    { wardId: 20269, districtId: 493, wardName: 'Phường An Hải Nam' },
    { wardId: 20257, districtId: 493, wardName: 'Phường Thọ Quang' },
    { wardId: 20260, districtId: 493, wardName: 'Phường Nại Hiên Đông' },
    { wardId: 20272, districtId: 493, wardName: 'Phường Mân Thái' },
    // Hải Châu (492)
    { wardId: 20227, districtId: 492, wardName: 'Phường Thạch Thang' },
    { wardId: 20230, districtId: 492, wardName: 'Phường Hải Châu' },
    { wardId: 20245, districtId: 492, wardName: 'Phường Hòa Cường Bắc' },
    { wardId: 20248, districtId: 492, wardName: 'Phường Hòa Cường Nam' },
    // Thanh Khê (491)
    { wardId: 20203, districtId: 491, wardName: 'Phường Vĩnh Trung' },
    { wardId: 20206, districtId: 491, wardName: 'Phường Tân Chính' },
    { wardId: 20218, districtId: 491, wardName: 'Phường Thanh Khê Tây' },
    // Liên Chiểu (490)
    { wardId: 20194, districtId: 490, wardName: 'Phường Hòa Khánh Bắc' },
    { wardId: 20195, districtId: 490, wardName: 'Phường Hòa Khánh Nam' },
    { wardId: 20197, districtId: 490, wardName: 'Phường Hòa Minh' },
    // Ngũ Hành Sơn (494)
    { wardId: 20284, districtId: 494, wardName: 'Phường Mỹ An' },
    { wardId: 20285, districtId: 494, wardName: 'Phường Khuê Mỹ' },
    { wardId: 20287, districtId: 494, wardName: 'Phường Hòa Hải' },
    // Cẩm Lệ (495)
    { wardId: 20305, districtId: 495, wardName: 'Phường Khuê Trung' },
    { wardId: 20308, districtId: 495, wardName: 'Phường Hòa Thọ Đông' },
    // Hòa Vang (497)
    { wardId: 20314, districtId: 497, wardName: 'Xã Hòa Tiến' },
    { wardId: 20320, districtId: 497, wardName: 'Xã Hòa Phong' },
    // Các quận/huyện tỉnh khác
    { wardId: 10001, districtId: 1, wardName: 'Phường Điện Biên' },
    { wardId: 10002, districtId: 2, wardName: 'Phường Hàng Trống' },
    { wardId: 10005, districtId: 5, wardName: 'Phường Dịch Vọng' },
    { wardId: 76001, districtId: 760, wardName: 'Phường Bến Nghé' },
    { wardId: 76901, districtId: 769, wardName: 'Phường Linh Chiểu' },
    { wardId: 77001, districtId: 770, wardName: 'Phường Võ Thị Sáu' },
    { wardId: 47401, districtId: 474, wardName: 'Phường Phú Hội' },
    { wardId: 47501, districtId: 475, wardName: 'Phường Thuận Hòa' },
    { wardId: 50201, districtId: 502, wardName: 'Phường An Mỹ' },
    { wardId: 50301, districtId: 503, wardName: 'Phường Minh An' },
    { wardId: 43601, districtId: 436, wardName: 'Phường Nam Hà' },
    { wardId: 44601, districtId: 446, wardName: 'Thị trấn Cẩm Xuyên' }
];

const getAllNations = (req, res) => {
    return res.status(200).json({ success: true, data: NATIONS });
};

const getAllProvinces = (req, res) => {
    return res.status(200).json({ success: true, data: PROVINCES });
};

const getAllDistricts = (req, res) => {
    const provinceId = Number(req.query.provinceId);
    const list = provinceId
        ? DISTRICTS.filter((d) => d.provinceId === provinceId)
        : DISTRICTS;
    return res.status(200).json({ success: true, data: list });
};

const getAllWards = (req, res) => {
    const districtId = Number(req.query.districtId);
    const list = districtId
        ? WARDS.filter((w) => w.districtId === districtId)
        : WARDS;
    return res.status(200).json({ success: true, data: list });
};

module.exports = {
    NATIONS,
    PROVINCES,
    DISTRICTS,
    WARDS,
    getAllNations,
    getAllProvinces,
    getAllDistricts,
    getAllWards
};