const Joi = require("joi");

const locationSchema = Joi.object({
  city: Joi.string().trim().allow(""),
  state: Joi.string().trim().allow(""),
  country: Joi.string().trim().allow(""),
});

const skillSchema = Joi.alternatives().try(
  Joi.string().trim().min(1),
  Joi.object({
    name: Joi.string().trim().min(1).required(),
    proficiency: Joi.string().valid(
      "Beginner",
      "Intermediate",
      "Advanced",
      "Expert",
    ),
    yearsOfExperience: Joi.number().min(0),
  }),
);

exports.updateProfileSchema = Joi.object({
  name: Joi.string().trim().min(2).max(50),
  email: Joi.string().email().lowercase(),
  profile: Joi.object({
    phone: Joi.string().trim().allow(""),
    location: locationSchema,
    bio: Joi.string().allow("").max(1000),
    skills: Joi.array().items(skillSchema),
  }),
  preferences: Joi.object({
    jobTypes: Joi.array().items(
      Joi.string().valid(
        "Full-Time",
        "Part-Time",
        "Contract",
        "Freelance",
        "Internship",
      ),
    ),
    workArrangements: Joi.array().items(
      Joi.string().valid("Remote", "Hybrid", "On-site"),
    ),
    desiredLocations: Joi.array().items(locationSchema),
    salaryRange: Joi.object({
      min: Joi.number().min(0),
      max: Joi.number().min(0),
      currency: Joi.string().trim(),
    }),
  }),
  settings: Joi.object({
    emailNotifications: Joi.boolean(),
    smsNotifications: Joi.boolean(),
    autoApplyEnabled: Joi.boolean(),
    profileVisibility: Joi.string().valid("Public", "Private"),
  }),
}).min(1);

exports.changePasswordSchema = Joi.object({
  currentPassword: Joi.string().min(8).required(),
  newPassword: Joi.string().min(8).required(),
});

exports.idParamSchema = Joi.object({
  id: Joi.string().hex().length(24).required()
});
