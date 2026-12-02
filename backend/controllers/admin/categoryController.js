// Architect: SP
const { Category } = require('../../models');

// Get all categories
exports.getAllCategories = async (req, res) => {
    try {
        const categories = await Category.find();
        res.status(200).json(categories);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Create new category
exports.createCategory = async (req, res) => {
    try {
        const rawName = (req.body.name || '').trim();
        if (!rawName) {
            return res.status(400).json({ message: 'Category name is required and cannot be empty.' });
        }

        const existing = await Category.findOne({ name: { $regex: new RegExp(`^${rawName}$`, 'i') } });
        if (existing) {
            return res.status(400).json({ message: `A category named '${rawName}' already exists.` });
        }

        const category = new Category({
            name: rawName
        });
        const newCategory = await category.save();
        res.status(201).json(newCategory);
    } catch (error) {
        res.status(400).json({ message: error.message || 'Error creating category' });
    }
};

// Delete category
exports.deleteCategory = async (req, res) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) {
            return res.status(404).json({ message: 'Category not found' });
        }
        await Category.findByIdAndDelete(req.params.id);
        res.status(200).json({ message: 'Category deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Update category
exports.updateCategory = async (req, res) => {
    try {
        const rawName = (req.body.name || '').trim();
        if (!rawName) {
            return res.status(400).json({ message: 'Category name is required and cannot be empty.' });
        }

        const category = await Category.findById(req.params.id);
        if (!category) {
            return res.status(404).json({ message: 'Category not found' });
        }

        const existing = await Category.findOne({
            _id: { $ne: req.params.id },
            name: { $regex: new RegExp(`^${rawName}$`, 'i') }
        });
        if (existing) {
            return res.status(400).json({ message: `Another category named '${rawName}' already exists.` });
        }
        
        category.name = rawName;
        const updatedCategory = await category.save();
        res.status(200).json(updatedCategory);
    } catch (error) {
        res.status(400).json({ message: error.message || 'Error updating category' });
    }
};
