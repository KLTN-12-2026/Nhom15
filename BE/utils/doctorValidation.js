const { onlyKeys } = require('./visitValidation');

const sizes = {
    doctorCode: 30,
    fullName: 150,
    specialty: 150,
    phone: 30,
    email: 254
};

exports.validateDoctor = (body, partial = false) => {
    const error = onlyKeys(body, [...Object.keys(sizes), 'isActive']);

    if (error) return error;

    if (!Object.keys(body).length) {
        return 'Cần nhập dữ liệu bác sĩ.';
    }

    for (const key of ['doctorCode', 'fullName', 'specialty']) {
        if (
            (!partial || key in body) &&
            (typeof body[key] !== 'string' || !body[key].trim())
        ) {
            return `${key} là chuỗi bắt buộc.`;
        }
    }

    for (const [key, max] of Object.entries(sizes)) {
        if (
            key in body &&
            (
                typeof body[key] !== 'string' ||
                body[key].trim().length > max
            )
        ) {
            return `${key} phải là chuỗi tối đa ${max} ký tự.`;
        }
    }

    if (
        'email' in body &&
        body.email.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
    ) {
        return 'Email không hợp lệ.';
    }

    if ('isActive' in body && typeof body.isActive !== 'boolean') {
        return 'isActive phải là true hoặc false.';
    }

    return null;
};